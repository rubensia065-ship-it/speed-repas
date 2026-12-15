import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight, BadgePercent, ChevronRight, Tag } from "lucide-react";
import { getPromotions } from "@/lib/data/catalog";

export const metadata: Metadata = {
  title: "Offres du moment",
  description:
    "Découvrez les offres et les menus du moment chez Speed Repas à Ouagadougou.",
  alternates: { canonical: "/offres" },
};

export default async function OffersPage() {
  const offers = await getPromotions("offer");
  const highlights = await getPromotions("hero");

  return (
    <div className="mx-auto w-full max-w-7xl px-4 pb-8 pt-5 sm:px-6 sm:pt-7 lg:px-8">
      <nav
        aria-label="Fil d'Ariane"
        className="flex items-center gap-1 text-[11px] font-semibold text-muted"
      >
        <Link href="/" className="transition hover:text-orange">Accueil</Link>
        <ChevronRight className="size-3" />
        <span className="text-ink">Offres</span>
      </nav>

      <div className="mt-3">
        <div className="flex items-center gap-2">
          <span className="grid size-6 place-items-center rounded-full bg-orange/10 text-orange">
            <Tag className="size-3.5" />
          </span>
          <p className="text-[10px] font-extrabold uppercase tracking-[0.18em] text-orange">
            À ne pas manquer
          </p>
        </div>
        <h1 className="mt-2 font-display text-[2rem] font-extrabold leading-none tracking-[-0.05em] sm:text-[2.6rem]">
          Offres du moment
        </h1>
        <p className="mt-2 max-w-xl text-[13px] leading-relaxed text-muted sm:text-sm">
          Les promotions et les sélections publiées par Speed Repas, mises à jour depuis
          l&apos;espace administrateur.
        </p>
      </div>

      {offers.length ? (
        <div className="mt-6 space-y-4">
          {offers.map((offer) => (
            <article
              key={offer.id}
              className="relative grid overflow-hidden rounded-[1.75rem] bg-leaf text-cream shadow-soft sm:grid-cols-[1fr_0.8fr] sm:rounded-[2.25rem]"
            >
              <div className="relative z-10 p-6 sm:p-8 lg:p-10">
                {offer.badge ? (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-cream/10 px-3 py-1.5 text-[10px] font-bold uppercase tracking-[0.16em] text-amber ring-1 ring-cream/15">
                    <BadgePercent className="size-3.5" />
                    {offer.badge}
                  </span>
                ) : null}
                <h2 className="text-balance mt-3 max-w-lg font-display text-[1.8rem] font-extrabold leading-[1.03] tracking-[-0.04em] sm:text-[2.4rem]">
                  {offer.title}
                </h2>
                {offer.subtitle ? (
                  <p className="mt-2.5 max-w-md text-[13px] leading-relaxed text-cream/70 sm:text-sm">
                    {offer.subtitle}
                  </p>
                ) : null}
                <Link
                  href={offer.cta_href || "/menu"}
                  className="group mt-5 inline-flex h-11 items-center gap-2 rounded-full bg-amber px-5 text-sm font-extrabold text-ink transition hover:bg-[#f7c35e]"
                >
                  {offer.cta_label || "Voir le menu"}
                  <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
                </Link>
              </div>
              <div className="relative h-52 sm:h-auto sm:min-h-[18rem]">
                {offer.image_url ? (
                  <Image
                    src={offer.image_url}
                    alt=""
                    fill
                    sizes="(max-width: 640px) 100vw, 38vw"
                    className="object-cover"
                  />
                ) : null}
                <div className="absolute inset-0 bg-gradient-to-t from-leaf via-leaf/20 to-transparent sm:bg-gradient-to-r sm:from-leaf sm:via-leaf/20 sm:to-transparent" />
              </div>
            </article>
          ))}
        </div>
      ) : (
        <div className="mt-6 flex flex-col items-center justify-center rounded-[2rem] border border-dashed border-line bg-white/60 px-6 py-16 text-center">
          <span className="grid size-14 place-items-center rounded-full bg-cream-deep text-orange">
            <Tag className="size-6" />
          </span>
          <h2 className="mt-4 font-display text-xl font-extrabold">Aucune offre publiée</h2>
          <p className="mt-1 max-w-sm text-sm text-muted">
            Les offres apparaîtront ici dès qu&apos;elles seront publiées depuis
            l&apos;espace administrateur.
          </p>
          <Link
            href="/menu"
            className="mt-5 rounded-full bg-ink px-5 py-3 text-sm font-bold text-cream transition hover:bg-orange"
          >
            Voir la carte
          </Link>
        </div>
      )}

      {highlights.length ? (
        <section className="mt-10" aria-labelledby="highlights-title">
          <h2 id="highlights-title" className="font-display text-xl font-extrabold tracking-tight">
            Les temps forts
          </h2>
          <div className="mt-4 grid gap-3 sm:grid-cols-3">
            {highlights.slice(0, 3).map((highlight) => (
              <Link
                key={highlight.id}
                href={highlight.cta_href || "/menu"}
                className="group relative aspect-[4/3] overflow-hidden rounded-2xl bg-ink"
              >
                {highlight.image_url ? (
                  <Image
                    src={highlight.image_url}
                    alt=""
                    fill
                    sizes="(max-width: 640px) 100vw, 33vw"
                    className="object-cover opacity-80 transition duration-700 group-hover:scale-105 group-hover:opacity-90"
                  />
                ) : null}
                <div className="absolute inset-0 bg-gradient-to-t from-ink via-ink/25 to-transparent" />
                <div className="absolute inset-x-0 bottom-0 p-4">
                  <p className="text-[9px] font-bold uppercase tracking-[0.16em] text-amber">
                    {highlight.badge}
                  </p>
                  <p className="mt-1 line-clamp-2 font-display text-base font-extrabold leading-tight text-cream">
                    {highlight.title}
                  </p>
                </div>
              </Link>
            ))}
          </div>
        </section>
      ) : null}
    </div>
  );
}
