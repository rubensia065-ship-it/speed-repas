"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Search, X } from "lucide-react";

export function SearchBar({
  initialValue = "",
  placeholder = "Rechercher un plat, un burger…",
  compact = false,
}: {
  initialValue?: string;
  placeholder?: string;
  compact?: boolean;
}) {
  const [value, setValue] = useState(initialValue);
  const router = useRouter();

  function submit(event: React.FormEvent) {
    event.preventDefault();
    const query = value.trim();
    router.push(query ? `/menu?q=${encodeURIComponent(query)}` : "/menu");
  }

  return (
    <form onSubmit={submit} role="search" className="relative w-full">
      <Search
        className="pointer-events-none absolute left-4 top-1/2 size-[18px] -translate-y-1/2 text-muted"
        strokeWidth={2.2}
        aria-hidden="true"
      />
      <input
        value={value}
        onChange={(event) => setValue(event.target.value)}
        placeholder={placeholder}
        aria-label="Rechercher dans le menu"
        className={`w-full rounded-2xl border border-line bg-white/80 pl-11 pr-24 text-base text-ink shadow-[0_1px_0_rgba(255,255,255,0.7)_inset] outline-none transition placeholder:text-muted/80 focus:border-orange/50 focus:bg-white focus:ring-4 focus:ring-orange/10 sm:text-[15px] ${
          compact ? "h-11" : "h-12"
        }`}
        type="search"
        enterKeyHint="search"
      />
      {value ? (
        <button
          type="button"
          onClick={() => setValue("")}
          aria-label="Effacer la recherche"
          className="absolute right-[4.2rem] top-1/2 grid size-9 -translate-y-1/2 place-items-center rounded-full text-muted transition hover:bg-cream-deep hover:text-ink sm:right-[4.4rem] sm:size-7"
        >
          <X className="size-4" />
        </button>
      ) : null}
      <button
        type="submit"
        className="absolute right-1.5 top-1/2 flex h-11 min-w-[4.4rem] -translate-y-1/2 items-center justify-center gap-1.5 rounded-xl bg-ink px-3.5 text-sm font-bold text-cream transition hover:bg-orange active:scale-95 sm:h-[38px] sm:min-w-0 sm:text-xs"
      >
        Chercher
      </button>
    </form>
  );
}
