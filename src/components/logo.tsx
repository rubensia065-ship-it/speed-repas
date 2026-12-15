import Link from "next/link";

export function Logo({
  href = "/",
  compact = false,
  inverse = false,
}: {
  href?: string;
  compact?: boolean;
  inverse?: boolean;
}) {
  return (
    <Link
      href={href}
      aria-label="Speed Repas — Accueil"
      className="group inline-flex items-center gap-2.5"
    >
      <span className="relative grid size-10 shrink-0 place-items-center overflow-hidden rounded-[14px] bg-orange shadow-[0_8px_20px_-8px_rgba(240,90,40,0.8)] transition-transform duration-300 group-hover:-rotate-3 group-hover:scale-105">
        <svg viewBox="0 0 32 32" className="size-6" aria-hidden="true">
          <path
            d="M17.6 3.5 7.8 18.1h6.3l-1.7 10.4 10.1-15h-6.2l1.3-10Z"
            fill="white"
          />
        </svg>
        <span className="absolute -right-1 -top-1 size-3 rounded-full bg-amber" />
      </span>
      <span className="leading-none">
        <span
          className={`font-display text-[1.35rem] font-extrabold tracking-[-0.045em] ${
            inverse ? "text-cream" : "text-ink"
          }`}
        >
          Speed<span className="text-orange">Repas</span>
        </span>
        {!compact ? (
          <span
            className={`mt-1 block text-[8.5px] font-bold uppercase tracking-[0.28em] ${
              inverse ? "text-cream/60" : "text-muted"
            }`}
          >
            Cuisiné · Livré · Rapide
          </span>
        ) : null}
      </span>
    </Link>
  );
}
