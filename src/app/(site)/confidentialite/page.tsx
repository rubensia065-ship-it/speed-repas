import type { Metadata } from "next";
import Link from "next/link";
import { ChevronRight, ShieldCheck } from "lucide-react";

export const metadata: Metadata = {
  title: "Politique de confidentialité",
  description:
    "Comment Speed Repas utilise les informations transmises lors d'une commande et respecte la vie privée de ses clients.",
  alternates: { canonical: "/confidentialite" },
};

export default function PrivacyPage() {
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
        <span className="text-ink">Confidentialité</span>
      </nav>

      <div className="mt-3 flex items-center gap-2">
        <span className="grid size-8 place-items-center rounded-full bg-leaf/10 text-leaf">
          <ShieldCheck className="size-4" />
        </span>
        <p className="text-[10px] font-extrabold uppercase tracking-[0.18em] text-leaf">
          Vos données, simplement
        </p>
      </div>
      <h1 className="mt-2 font-display text-[2rem] font-extrabold leading-none tracking-[-0.05em] sm:text-[2.6rem]">
        Politique de confidentialité
      </h1>
      <p className="mt-2 text-xs text-muted">Dernière mise à jour : décembre 2026</p>

      <div className="mt-6 space-y-6 text-sm leading-relaxed text-ink-soft">
        <section>
          <h2 className="font-display text-lg font-extrabold text-ink">
            Informations collectées
          </h2>
          <p className="mt-2">
            Lors d&apos;une commande, nous enregistrons uniquement les informations
            nécessaires à la préparation et à la livraison : nom, numéro de téléphone,
            quartier, adresse, indications éventuelles et contenu de la commande.
          </p>
          <p className="mt-2">
            Aucun compte client n&apos;est nécessaire. Votre profil (nom, téléphone,
            adresse) est enregistré dans le stockage local de votre navigateur pour
            pré-remplir vos prochaines commandes. Vous pouvez l&apos;effacer depuis la page
            Profil.
          </p>
        </section>

        <section>
          <h2 className="font-display text-lg font-extrabold text-ink">
            Utilisation des données
          </h2>
          <ul className="mt-2 list-disc space-y-1.5 pl-5 text-muted">
            <li>Préparer, livrer et suivre votre commande.</li>
            <li>Vous contacter en cas de question ou d&apos;indisponibilité d&apos;un plat.</li>
            <li>Améliorer la qualité du service et du menu proposé.</li>
          </ul>
          <p className="mt-2">
            Vos informations ne sont ni vendues ni cédées à des tiers. Elles ne sont
            partagées qu&apos;avec les personnes chargées de préparer ou de livrer votre
            commande.
          </p>
        </section>

        <section>
          <h2 className="font-display text-lg font-extrabold text-ink">Conservation</h2>
          <p className="mt-2">
            Les commandes sont conservées le temps nécessaire au suivi et à la gestion
            comptable du restaurant. L&apos;historique affiché sur votre appareil peut être
            supprimé à tout moment depuis la page Profil.
          </p>
        </section>

        <section>
          <h2 className="font-display text-lg font-extrabold text-ink">
            Suivi de commande
          </h2>
          <p className="mt-2">
            Chaque commande possède un lien de suivi privé. Toute personne disposant de ce
            lien peut consulter l&apos;état de la commande et son contenu, sans voir votre
            numéro de téléphone complet. Ne partagez ce lien qu&apos;avec des personnes de
            confiance.
          </p>
        </section>

        <section>
          <h2 className="font-display text-lg font-extrabold text-ink">Vos droits</h2>
          <p className="mt-2">
            Vous pouvez demander l&apos;accès, la correction ou la suppression des
            informations liées à vos commandes en contactant le restaurant. Nous répondons
            dans les meilleurs délais.
          </p>
        </section>
      </div>

      <div className="mt-8 flex gap-2">
        <Link
          href="/mentions-legales"
          className="inline-flex h-10 items-center rounded-full border border-line bg-white/70 px-4 text-xs font-bold transition hover:border-orange/30 hover:text-orange"
        >
          Mentions légales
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
