import type { Metadata } from "next";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { getStoreSettings } from "@/lib/data/catalog";

export const metadata: Metadata = {
  title: "Mentions légales",
  description:
    "Informations légales du service de commande et de livraison de repas Speed Repas à Ouagadougou.",
  alternates: { canonical: "/mentions-legales" },
};

export default async function LegalPage() {
  const settings = await getStoreSettings();

  return (
    <div className="mx-auto w-full max-w-3xl px-4 pb-10 pt-5 sm:px-6 sm:pt-8">
      <nav
        aria-label="Fil d'Ariane"
        className="flex items-center gap-1 text-[11px] font-semibold text-muted"
      >
        <Link href="/" className="transition hover:text-orange">
          Accueil
        </Link>
        <ChevronRight className="size-3" />
        <span className="text-ink">Mentions légales</span>
      </nav>

      <h1 className="mt-3 font-display text-[2rem] font-extrabold leading-none tracking-[-0.05em] sm:text-[2.6rem]">
        Mentions légales
      </h1>
      <p className="mt-2 text-xs text-muted">Dernière mise à jour : décembre 2026</p>

      <div className="prose-speed mt-6 space-y-6 text-sm leading-relaxed text-ink-soft">
        <section>
          <h2 className="font-display text-lg font-extrabold text-ink">Éditeur du site</h2>
          <p className="mt-2">
            Le site Speed Repas est édité par Speed Repas, service de restauration et de
            livraison de repas.
          </p>
          <ul className="mt-2 space-y-1 text-muted">
            <li>Adresse : {settings.restaurant_address || "Ouagadougou, Burkina Faso"}</li>
            {settings.restaurant_phone ? <li>Téléphone : {settings.restaurant_phone}</li> : null}
          </ul>
        </section>

        <section>
          <h2 className="font-display text-lg font-extrabold text-ink">Commandes</h2>
          <p className="mt-2">
            Les commandes passées sur le site sont préparées par Speed Repas et livrées dans
            les quartiers desservis à Ouagadougou, ou retirées sur place. Les prix sont
            indiqués en francs CFA (FCFA), toutes taxes comprises. Les frais de livraison
            sont affichés avant la validation de la commande.
          </p>
          <p className="mt-2">
            Le paiement s&apos;effectue selon les modalités convenues avec le restaurant au
            moment de la confirmation. Aucun paiement en ligne n&apos;est débité par ce site.
          </p>
        </section>

        <section>
          <h2 className="font-display text-lg font-extrabold text-ink">Responsabilité</h2>
          <p className="mt-2">
            Speed Repas met tout en œuvre pour assurer l&apos;exactitude des informations
            publiées (plats, prix, disponibilité). Une commande peut être annulée si un
            produit n&apos;est plus disponible ; vous en serez informé par téléphone.
          </p>
        </section>

        <section>
          <h2 className="font-display text-lg font-extrabold text-ink">Propriété intellectuelle</h2>
          <p className="mt-2">
            L&apos;identité visuelle, les textes et les visuels du site Speed Repas ne peuvent
            pas être reproduits sans autorisation. Les photographies de plats sont utilisées
            à titre illustratif et peuvent différer de la présentation réelle.
          </p>
        </section>

        <section>
          <h2 className="font-display text-lg font-extrabold text-ink">Contact</h2>
          <p className="mt-2">
            Pour toute question relative à une commande, contactez le restaurant
            {settings.restaurant_phone ? (
              <>
                {" "}
                au{" "}
                <a
                  href={`tel:${settings.restaurant_phone}`}
                  className="font-bold text-orange hover:underline"
                >
                  {settings.restaurant_phone}
                </a>
              </>
            ) : (
              " via les coordonnées affichées en pied de page"
            )}
            .
          </p>
        </section>
      </div>

      <div className="mt-8 flex gap-2">
        <Link
          href="/confidentialite"
          className="inline-flex h-10 items-center rounded-full border border-line bg-white/70 px-4 text-xs font-bold transition hover:border-orange/30 hover:text-orange"
        >
          Confidentialité
        </Link>
        <Link
          href="/menu"
          className="inline-flex h-10 items-center rounded-full bg-ink px-4 text-xs font-bold text-cream transition hover:bg-orange"
        >
          Retour au menu
        </Link>
      </div>
    </div>
  );
}
