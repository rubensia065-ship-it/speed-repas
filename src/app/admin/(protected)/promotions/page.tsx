import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Megaphone, Pencil } from "lucide-react";
import { ConfirmSubmitButton } from "@/components/admin/confirm-submit-button";
import { PromotionForm } from "@/components/admin/promotion-form";
import { requireAdmin } from "@/lib/auth";
import { getAdminPromotions } from "@/lib/data/admin";
import { deletePromotionAction } from "@/app/admin/(protected)/actions";

export const metadata: Metadata = { title: "Bannières" };

type SearchParams = Promise<{
  edit?: string;
  saved?: string;
  deleted?: string;
}>;

export default async function AdminPromotionsPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  await requireAdmin();
  const params = await searchParams;
  const promotions = await getAdminPromotions();
  const editing = promotions.find((promotion) => promotion.id === params.edit);
  const heroCount = promotions.filter((promotion) => promotion.placement === "hero").length;
  const nextHeroOrder =
    Math.max(
      0,
      ...promotions
        .filter((promotion) => promotion.placement === "hero")
        .map((promotion) => promotion.sort_order),
    ) + 1;
  const nextOfferOrder =
    Math.max(
      0,
      ...promotions
        .filter((promotion) => promotion.placement === "offer")
        .map((promotion) => promotion.sort_order),
    ) + 1;

  return (
    <div>
      <p className="text-[10px] font-extrabold uppercase tracking-[0.18em] text-orange">
        Communication
      </p>
      <h1 className="mt-1.5 font-display text-[1.8rem] font-extrabold leading-none tracking-[-0.05em] sm:text-[2.2rem]">
        Bannières & offres
      </h1>
      <p className="mt-1.5 text-xs text-muted">
        Le carrousel d&apos;accueil ({heroCount} visuel{heroCount > 1 ? "s" : ""}) et la
        bannière d&apos;offre sont entièrement pilotés ici.
      </p>

      {params.saved ? (
        <p className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-semibold text-emerald-700">
          Bannière enregistrée.
        </p>
      ) : null}
      {params.deleted ? (
        <p className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-semibold text-emerald-700">
          Bannière supprimée.
        </p>
      ) : null}

      <div className="mt-5 grid items-start gap-4 lg:grid-cols-[1.15fr_0.85fr]">
        <div className="space-y-2.5">
          {promotions.length ? (
            promotions.map((promotion) => (
              <article
                key={promotion.id}
                className="flex items-center gap-3 rounded-2xl border border-line bg-white/80 p-3"
              >
                <div className="relative h-16 w-24 shrink-0 overflow-hidden rounded-xl bg-cream-deep">
                  {promotion.image_url ? (
                    <Image
                      src={promotion.image_url}
                      alt=""
                      fill
                      sizes="96px"
                      className="object-cover"
                    />
                  ) : null}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="rounded-full bg-cream-deep px-1.5 py-0.5 text-[8.5px] font-extrabold uppercase tracking-wide text-ink-soft">
                      {promotion.placement === "hero" ? "Carrousel" : "Offre"}
                    </span>
                    {!promotion.is_active ? (
                      <span className="rounded-full bg-red-50 px-1.5 py-0.5 text-[8.5px] font-extrabold uppercase text-red-600">
                        Masquée
                      </span>
                    ) : null}
                  </div>
                  <p className="mt-1 truncate text-xs font-bold">{promotion.title}</p>
                  <p className="truncate text-[10px] text-muted">
                    {promotion.badge || promotion.cta_label}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  <Link
                    href={`/admin/promotions?edit=${promotion.id}`}
                    aria-label="Modifier la bannière"
                    className="grid size-8 place-items-center rounded-lg text-muted transition hover:bg-cream-deep hover:text-ink"
                  >
                    <Pencil className="size-3.5" />
                  </Link>
                  <form action={deletePromotionAction}>
                    <input type="hidden" name="id" value={promotion.id} />
                    <ConfirmSubmitButton
                      iconOnly
                      message="Supprimer cette bannière ?"
                    />
                  </form>
                </div>
              </article>
            ))
          ) : (
            <div className="rounded-2xl border border-dashed border-line bg-white/60 px-5 py-12 text-center">
              <Megaphone className="mx-auto size-7 text-orange" />
              <p className="mt-2 text-sm font-bold">Aucune bannière</p>
              <p className="mt-1 text-[11px] text-muted">
                Créez votre premier visuel pour animer l&apos;accueil.
              </p>
            </div>
          )}
        </div>

        <PromotionForm
          key={editing?.id ?? "new"}
          promotion={editing}
          suggestedOrder={editing ? editing.sort_order : nextHeroOrder || nextOfferOrder}
        />
      </div>
    </div>
  );
}
