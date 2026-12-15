import Image from "next/image";
import Link from "next/link";
import { LayoutGrid } from "lucide-react";
import type { Category } from "@/lib/types";

export function CategoryRail({
  categories,
  selected,
}: {
  categories: Category[];
  selected?: string;
}) {
  return (
    <section aria-labelledby="categories-title" className="mt-7 sm:mt-9">
      <div className="mb-3.5 flex items-end justify-between gap-4 sm:mb-4">
        <div>
          <h2
            id="categories-title"
            className="font-display text-lg font-extrabold tracking-[-0.035em] sm:text-xl"
          >
            Explorer par envie
          </h2>
          <p className="mt-0.5 text-xs text-muted sm:text-[13px]">
            Choisissez une catégorie pour trouver votre prochain repas.
          </p>
        </div>
        <Link
          href="/menu"
          className="hidden shrink-0 text-xs font-bold text-orange transition hover:text-orange-deep sm:block"
        >
          Tout le menu →
        </Link>
      </div>

      <div className="no-scrollbar -mx-4 flex gap-3 overflow-x-auto px-4 pb-1 sm:mx-0 sm:gap-5 sm:px-0">
        <Link
          href="/menu"
          className="group flex min-w-[4.5rem] flex-col items-center gap-2 text-center"
        >
          <span
            className={`grid size-[4.35rem] place-items-center rounded-full border transition duration-300 group-hover:-translate-y-0.5 ${
              !selected
                ? "border-orange bg-orange text-white shadow-[0_10px_24px_-12px_rgba(240,90,40,0.9)]"
                : "border-line bg-white/75 text-ink group-hover:border-orange/40"
            }`}
          >
            <LayoutGrid className="size-6" strokeWidth={2} />
          </span>
          <span
            className={`text-[11.5px] font-bold sm:text-xs ${
              !selected ? "text-orange" : "text-ink-soft"
            }`}
          >
            Tout
          </span>
        </Link>

        {categories.map((category) => {
          const active = selected === category.slug;
          return (
            <Link
              key={category.id}
              href={`/menu?category=${encodeURIComponent(category.slug)}`}
              className="group flex min-w-[4.5rem] flex-col items-center gap-2 text-center"
              aria-current={active ? "page" : undefined}
            >
              <span
                className={`relative size-[4.35rem] overflow-hidden rounded-full border-2 bg-cream-deep p-0.5 transition duration-300 group-hover:-translate-y-0.5 ${
                  active
                    ? "border-orange shadow-[0_10px_24px_-12px_rgba(240,90,40,0.9)]"
                    : "border-transparent group-hover:border-orange/30"
                }`}
              >
                {category.image_url ? (
                  <Image
                    src={category.image_url}
                    alt=""
                    fill
                    sizes="70px"
                    className="rounded-full object-cover transition duration-500 group-hover:scale-110"
                  />
                ) : (
                  <span className="grid size-full place-items-center rounded-full bg-cream-deep font-display text-lg font-bold text-orange">
                    {category.name.slice(0, 1)}
                  </span>
                )}
              </span>
              <span
                className={`max-w-[5rem] truncate text-[11.5px] font-bold sm:text-xs ${
                  active ? "text-orange" : "text-ink-soft"
                }`}
              >
                {category.name}
              </span>
            </Link>
          );
        })}
      </div>
    </section>
  );
}
