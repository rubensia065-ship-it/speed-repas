import Link from "next/link";
import { Logo } from "@/components/logo";
import { SearchX } from "lucide-react";

export default function NotFound() {
  return (
    <div className="grid min-h-dvh place-items-center bg-cream px-5 py-16">
      <div className="w-full max-w-md text-center">
        <div className="flex justify-center">
          <Logo />
        </div>
        <span className="mx-auto mt-8 grid size-16 place-items-center rounded-full bg-cream-deep text-orange">
          <SearchX className="size-7" />
        </span>
        <p className="mt-5 text-[10px] font-extrabold uppercase tracking-[0.2em] text-orange">
          Erreur 404
        </p>
        <h1 className="mt-2 font-display text-3xl font-extrabold tracking-[-0.05em]">
          Cette page n&apos;existe pas
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-muted">
          Le lien est peut-être obsolète ou le plat a été retiré de la carte.
        </p>
        <div className="mt-6 flex flex-col justify-center gap-2 sm:flex-row">
          <Link
            href="/menu"
            className="flex h-11 items-center justify-center rounded-full bg-orange px-5 text-sm font-bold text-white transition hover:bg-orange-deep"
          >
            Découvrir le menu
          </Link>
          <Link
            href="/"
            className="flex h-11 items-center justify-center rounded-full border border-line bg-white px-5 text-sm font-bold transition hover:border-orange/30 hover:text-orange"
          >
            Retour à l&apos;accueil
          </Link>
        </div>
      </div>
    </div>
  );
}
