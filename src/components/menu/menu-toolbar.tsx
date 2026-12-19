"use client";

import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowDownUp, Search, X } from "lucide-react";

const SORTS = [
  { value: "recommended", label: "Recommandés" },
  { value: "price_asc", label: "Prix croissant" },
  { value: "price_desc", label: "Prix décroissant" },
  { value: "rating", label: "Mieux notés" },
];

export function MenuToolbar({ initialQuery, sort }: { initialQuery: string; sort: string }) {
  const [query, setQuery] = useState(initialQuery);
  const router = useRouter();
  const searchParams = useSearchParams();

  function push(next: { q?: string; sort?: string }) {
    const params = new URLSearchParams(searchParams.toString());
    if (next.q !== undefined) {
      if (next.q.trim()) params.set("q", next.q.trim());
      else params.delete("q");
    }
    if (next.sort !== undefined) {
      if (next.sort && next.sort !== "recommended") params.set("sort", next.sort);
      else params.delete("sort");
    }
    router.push(`/menu${params.toString() ? `?${params.toString()}` : ""}`);
  }

  return (
    <div className="mt-5 flex flex-col gap-2.5 sm:flex-row sm:items-center">
      <form
        className="relative flex-1"
        onSubmit={(event) => {
          event.preventDefault();
          push({ q: query });
        }}
        role="search"
      >
        <Search className="pointer-events-none absolute left-4 top-1/2 z-10 size-[18px] -translate-y-1/2 text-muted" />
        <input
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Rechercher un plat par nom…"
          aria-label="Rechercher un produit"
          enterKeyHint="search"
          className="h-[52px] w-full rounded-2xl border border-line bg-white/80 pl-11 pr-24 text-base outline-none transition placeholder:text-muted/80 focus:border-orange/50 focus:bg-white focus:ring-4 focus:ring-orange/10 sm:text-[15px]"
        />
        {query ? (
          <button
            type="button"
            aria-label="Effacer"
            onClick={() => {
              setQuery("");
              push({ q: "" });
            }}
            className="absolute right-[5.3rem] top-1/2 grid size-10 -translate-y-1/2 place-items-center rounded-full text-muted hover:bg-cream-deep hover:text-ink sm:size-8"
          >
            <X className="size-4" />
          </button>
        ) : null}
        <button
          type="submit"
          className="absolute right-1.5 top-1/2 grid h-11 min-w-[4.4rem] -translate-y-1/2 place-items-center rounded-xl bg-ink px-4 text-sm font-bold text-cream transition hover:bg-orange active:scale-95 sm:h-[38px] sm:text-xs"
        >
          Chercher
        </button>
      </form>

      <label className="relative flex h-[50px] items-center gap-2 rounded-2xl border border-line bg-white/80 pl-4 pr-2 text-sm">
        <ArrowDownUp className="size-4 text-muted" />
        <span className="sr-only">Trier les produits</span>
        <select
          value={sort}
          onChange={(event) => push({ sort: event.target.value })}
          className="h-full cursor-pointer appearance-none bg-transparent pr-8 text-xs font-bold text-ink outline-none"
        >
          {SORTS.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
        <span className="pointer-events-none absolute right-3 text-[10px] text-muted">▼</span>
      </label>
    </div>
  );
}
