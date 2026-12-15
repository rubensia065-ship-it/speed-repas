import type { Metadata } from "next";
import { ChevronRight } from "lucide-react";
import Link from "next/link";
import { ProfilePanel } from "@/components/profile/profile-panel";

export const metadata: Metadata = {
  title: "Mon profil",
  description: "Vos informations de livraison et l'historique de vos commandes Speed Repas.",
  robots: { index: false, follow: false },
};

export default function ProfilePage() {
  return (
    <div className="mx-auto w-full max-w-4xl px-4 pb-10 pt-5 sm:px-6 sm:pt-7">
      <nav
        aria-label="Fil d'Ariane"
        className="flex items-center gap-1 text-[11px] font-semibold text-muted"
      >
        <Link href="/" className="transition hover:text-orange">Accueil</Link>
        <ChevronRight className="size-3" />
        <span className="text-ink">Profil</span>
      </nav>
      <h1 className="mt-3 font-display text-[2rem] font-extrabold leading-none tracking-[-0.05em] sm:text-[2.6rem]">
        Mon profil
      </h1>
      <p className="mt-2 max-w-lg text-[13px] leading-relaxed text-muted sm:text-sm">
        Gardez vos coordonnées à portée de main pour commander encore plus vite.
      </p>
      <ProfilePanel />
    </div>
  );
}
