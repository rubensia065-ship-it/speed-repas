"use client";

import { useEffect } from "react";
import Link from "next/link";
import { AlertTriangle, RotateCcw } from "lucide-react";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="grid min-h-dvh place-items-center bg-cream px-5 py-16">
      <div className="w-full max-w-md text-center">
        <span className="mx-auto grid size-16 place-items-center rounded-full bg-orange/10 text-orange">
          <AlertTriangle className="size-7" />
        </span>
        <p className="mt-5 text-[10px] font-extrabold uppercase tracking-[0.2em] text-orange">
          Une erreur est survenue
        </p>
        <h1 className="mt-2 font-display text-3xl font-extrabold tracking-[-0.05em]">
          Impossible d&apos;afficher cette page
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-muted">
          Réessayez dans un instant. Si le problème persiste, le restaurant peut être
          contacté directement.
        </p>
        <div className="mt-6 flex flex-col justify-center gap-2 sm:flex-row">
          <button
            type="button"
            onClick={reset}
            className="flex h-11 items-center justify-center gap-2 rounded-full bg-orange px-5 text-sm font-bold text-white transition hover:bg-orange-deep"
          >
            <RotateCcw className="size-4" /> Réessayer
          </button>
          <Link
            href="/menu"
            className="flex h-11 items-center justify-center rounded-full border border-line bg-white px-5 text-sm font-bold transition hover:border-orange/30 hover:text-orange"
          >
            Retour au menu
          </Link>
        </div>
      </div>
    </div>
  );
}
