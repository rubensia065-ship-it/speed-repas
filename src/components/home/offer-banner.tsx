import Image from "next/image";
import Link from "next/link";
import { ArrowRight, BadgePercent, Sparkles } from "lucide-react";
import type { Promotion } from "@/lib/types";

export function OfferBanner({ promotion }: { promotion: Promotion | null }) {
  if (!promotion) return null;

  return (
    <section className="mt-10 sm:mt-14" aria-labelledby="offer-title">
      <div className="relative overflow-hidden rounded-[1.75rem] bg-leaf text-cream shadow-soft sm:rounded-[2.25rem]">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_88%_20%,rgba(242,180,65,0.28),transparent_42%)]" />
        <div className="absolute -bottom-24 -left-16 size-64 rounded-full border border-cream/10" />
        <div className="absolute -right-20 -top-24 size-72 rounded-full border border-cream/10" />
        <div className="relative grid min-h-[16rem] items-center gap-4 sm:grid-cols-[1.15fr_0.85fr]">
          <div className="z-10 p-6 sm:p-9 lg:p-11">
            {promotion.badge ? (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-cream/10 px-3 py-1.5 text-[10px] font-bold uppercase tracking-[0.16em] text-amber ring-1 ring-cream/15">
                <BadgePercent className="size-3.5" />
                {promotion.badge}
              </span>
            ) : null}
            <h2
              id="offer-title"
              className="text-balance mt-3 max-w-md font-display text-[1.65rem] font-extrabold leading-[1.05] tracking-[-0.04em] sm:text-[2.2rem]"
            >
              {promotion.title}
            </h2>
            {promotion.subtitle ? (
              <p className="mt-2.5 max-w-sm text-[13px] leading-relaxed text-cream/70 sm:text-sm">
                {promotion.subtitle}
              </p>
            ) : null}
            <Link
              href={promotion.cta_href || "/offres"}
              className="group mt-5 inline-flex h-11 items-center gap-2 rounded-full bg-amber px-5 text-sm font-extrabold text-ink transition hover:bg-[#f7c35e]"
            >
              {promotion.cta_label || "Voir les offres"}
              <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
            </Link>
          </div>

          <div className="relative h-48 w-full sm:h-full sm:min-h-[16rem]">
            {promotion.image_url ? (
              <Image
                src={promotion.image_url}
                alt=""
                fill
                sizes="(max-width: 640px) 100vw, 40vw"
                className="object-cover object-center sm:rounded-l-[2.5rem]"
              />
            ) : null}
            <div className="absolute inset-0 bg-gradient-to-t from-leaf via-leaf/20 to-transparent sm:bg-gradient-to-r sm:from-leaf sm:via-leaf/30 sm:to-transparent" />
            <span className="absolute right-4 top-4 grid size-11 place-items-center rounded-full bg-ink/30 text-amber backdrop-blur-md sm:right-5 sm:top-5">
              <Sparkles className="size-5" />
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}
