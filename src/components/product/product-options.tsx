"use client";

import { useMemo, useState } from "react";
import { Minus, Plus, ShoppingBag } from "lucide-react";
import { useCart } from "@/components/cart/cart-provider";
import { formatFcfa } from "@/lib/format";
import type { ProductDetail } from "@/lib/types";

export function ProductOptions({ product }: { product: ProductDetail }) {
  const { addLine } = useCart();
  const [quantity, setQuantity] = useState(1);
  const [selection, setSelection] = useState<Record<string, string[]>>(() =>
    Object.fromEntries(
      product.option_groups.map((group) => [
        group.id,
        group.values
          .filter((value) => value.is_default)
          .slice(0, group.max_selections)
          .map((value) => value.id),
      ]),
    ),
  );

  const selectedValues = useMemo(
    () =>
      product.option_groups.flatMap((group) =>
        group.values
          .filter((value) => selection[group.id]?.includes(value.id))
          .map((value) => ({
            groupId: group.id,
            groupName: group.name,
            valueId: value.id,
            valueName: value.name,
            priceDeltaFcfa: value.price_delta_fcfa,
          })),
      ),
    [product.option_groups, selection],
  );

  const unitPrice =
    product.price_fcfa +
    selectedValues.reduce((sum, value) => sum + value.priceDeltaFcfa, 0);

  const missingRequired = product.option_groups.filter(
    (group) => group.is_required && (selection[group.id]?.length ?? 0) === 0,
  );

  function toggle(groupId: string, valueId: string, max: number) {
    setSelection((current) => {
      const selected = current[groupId] ?? [];
      if (selected.includes(valueId)) {
        return { ...current, [groupId]: selected.filter((id) => id !== valueId) };
      }
      if (max <= 1) return { ...current, [groupId]: [valueId] };
      if (selected.length >= max) return current;
      return { ...current, [groupId]: [...selected, valueId] };
    });
  }

  function add() {
    if (missingRequired.length) return;
    addLine({
      productId: product.id,
      slug: product.slug,
      name: product.name,
      imageUrl: product.image_url,
      basePriceFcfa: product.price_fcfa,
      quantity,
      options: selectedValues,
    });
  }

  return (
    <div>
      {product.option_groups.length ? (
        <div className="mt-6 space-y-5">
          {product.option_groups.map((group) => {
            const selected = selection[group.id] ?? [];
            return (
              <fieldset key={group.id}>
                <legend className="flex w-full items-center justify-between gap-2 text-sm font-bold">
                  <span>
                    {group.name}
                    {group.is_required ? (
                      <span className="ml-1.5 text-[10px] font-bold uppercase tracking-wide text-orange">
                        Requis
                      </span>
                    ) : (
                      <span className="ml-1.5 text-[10px] font-medium uppercase tracking-wide text-muted">
                        Facultatif
                      </span>
                    )}
                  </span>
                  {group.max_selections > 1 ? (
                    <span className="text-[10px] font-medium text-muted">
                      {selected.length}/{group.max_selections}
                    </span>
                  ) : null}
                </legend>
                <div className="mt-2.5 grid gap-2 sm:grid-cols-2">
                  {group.values.map((value) => {
                    const active = selected.includes(value.id);
                    return (
                      <button
                        key={value.id}
                        type="button"
                        onClick={() => toggle(group.id, value.id, group.max_selections)}
                        aria-pressed={active}
                        className={`flex items-center justify-between gap-3 rounded-xl border px-3.5 py-3 text-left text-sm transition ${
                          active
                            ? "border-orange bg-orange/[0.07] ring-1 ring-orange/30"
                            : "border-line bg-white/70 hover:border-orange/30"
                        }`}
                      >
                        <span className="flex items-center gap-2.5">
                          <span
                            className={`grid size-4 place-items-center rounded-full border ${
                              active ? "border-orange" : "border-line"
                            }`}
                          >
                            {active ? <span className="size-2 rounded-full bg-orange" /> : null}
                          </span>
                          <span className="font-semibold">{value.name}</span>
                        </span>
                        <span className="shrink-0 text-xs font-bold text-muted">
                          {value.price_delta_fcfa > 0
                            ? `+ ${formatFcfa(value.price_delta_fcfa)}`
                            : "Inclus"}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </fieldset>
            );
          })}
        </div>
      ) : null}

      <div className="mt-7 rounded-2xl border border-line bg-cream/70 p-3.5">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center rounded-full border border-line bg-white p-1">
            <button
              type="button"
              aria-label="Diminuer la quantité"
              onClick={() => setQuantity((value) => Math.max(1, value - 1))}
              className="grid size-11 place-items-center rounded-full text-ink transition hover:bg-cream-deep active:scale-95 sm:size-9"
            >
              <Minus className="size-4" />
            </button>
            <span className="w-9 text-center text-base font-bold sm:w-8 sm:text-sm" aria-live="polite">
              {quantity}
            </span>
            <button
              type="button"
              aria-label="Augmenter la quantité"
              onClick={() => setQuantity((value) => Math.min(20, value + 1))}
              className="grid size-11 place-items-center rounded-full text-ink transition hover:bg-cream-deep active:scale-95 sm:size-9"
            >
              <Plus className="size-4" />
            </button>
          </div>
          <div className="text-right">
            <p className="text-[10px] font-bold uppercase tracking-wider text-muted">Total</p>
            <p className="font-display text-xl font-extrabold tracking-tight">
              {formatFcfa(unitPrice * quantity)}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={add}
          disabled={missingRequired.length > 0}
          className="mt-3 flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-orange text-sm font-bold text-white shadow-[0_14px_28px_-14px_rgba(240,90,40,0.9)] transition hover:bg-orange-deep disabled:cursor-not-allowed disabled:bg-sand disabled:text-muted disabled:shadow-none"
        >
          <ShoppingBag className="size-4.5" />
          {missingRequired.length
            ? `Choisissez : ${missingRequired.map((group) => group.name).join(", ")}`
            : `Ajouter au panier · ${formatFcfa(unitPrice * quantity)}`}
        </button>
      </div>
    </div>
  );
}
