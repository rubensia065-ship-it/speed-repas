import Link from "next/link";
import { Camera, Clock3, MapPin, Phone } from "lucide-react";
import { Logo } from "@/components/logo";
import type { StoreSettings } from "@/lib/types";

export function SiteFooter({ settings }: { settings: StoreSettings }) {
  return (
    <footer className="mt-16 bg-ink pb-[calc(7rem+env(safe-area-inset-bottom))] pt-12 text-cream md:pb-10">
      <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid gap-10 md:grid-cols-[1.3fr_1fr_1fr]">
          <div>
            <Logo inverse />
            <p className="mt-4 max-w-xs text-sm leading-relaxed text-cream/60">
              Des plats généreux préparés à la commande et livrés rapidement à Ouagadougou.
            </p>
            <div className="mt-5 space-y-2 text-sm text-cream/70">
              <p className="flex items-start gap-2">
                <MapPin className="mt-0.5 size-4 shrink-0 text-amber" />
                {settings.restaurant_address || "Ouagadougou, Burkina Faso"}
              </p>
              {settings.restaurant_hours ? (
                <p className="flex items-start gap-2">
                  <Clock3 className="mt-0.5 size-4 shrink-0 text-amber" />
                  {settings.restaurant_hours}
                </p>
              ) : null}
              {settings.restaurant_phone ? (
                <a
                  href={`tel:${settings.restaurant_phone}`}
                  className="flex items-start gap-2 transition hover:text-cream"
                >
                  <Phone className="mt-0.5 size-4 shrink-0 text-amber" />
                  {settings.restaurant_phone}
                </a>
              ) : null}
            </div>
          </div>

          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-cream/40">
              Explorer
            </p>
            <ul className="mt-4 space-y-2.5 text-sm text-cream/75">
              <li><Link className="transition hover:text-amber" href="/menu">Notre carte</Link></li>
              <li><Link className="transition hover:text-amber" href="/offres">Offres du moment</Link></li>
              <li><Link className="transition hover:text-amber" href="/commandes">Suivre ma commande</Link></li>
              <li><Link className="transition hover:text-amber" href="/profil">Mon profil</Link></li>
            </ul>
          </div>

          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-cream/40">
              Informations
            </p>
            <ul className="mt-4 space-y-2.5 text-sm text-cream/75">
              <li><Link className="transition hover:text-amber" href="/mentions-legales">Mentions légales</Link></li>
              <li><Link className="transition hover:text-amber" href="/confidentialite">Confidentialité</Link></li>
              <li><Link className="transition hover:text-amber" href="/admin/login">Espace administrateur</Link></li>
              {settings.instagram_url ? (
                <li>
                  <a
                    href={settings.instagram_url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-2 transition hover:text-amber"
                  >
                    <Camera className="size-4" /> Instagram
                  </a>
                </li>
              ) : null}
            </ul>
          </div>
        </div>

        <div className="mt-10 flex flex-col gap-3 border-t border-cream/10 pt-5 text-xs text-cream/40 sm:flex-row sm:items-center sm:justify-between">
          <p>© {new Date().getFullYear()} Speed Repas. Tous droits réservés.</p>
          <p>Fait avec soin à Ouagadougou.</p>
        </div>
      </div>
    </footer>
  );
}
