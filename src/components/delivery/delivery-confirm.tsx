"use client";

import { useActionState, useEffect } from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  Bike,
  CheckCircle2,
  Clock3,
  Loader2,
  MapPin,
  PackageCheck,
  Phone,
  ShieldCheck,
  XCircle,
} from "lucide-react";
import { formatDateFr, formatFcfa } from "@/lib/format";
import {
  confirmDeliveryAction,
  type ConfirmDeliveryState,
} from "@/app/livraison/[token]/actions";
import type { DeliveryPageState } from "@/lib/data/delivery-confirmation";

export function DeliveryConfirm({
  token,
  initial,
}: {
  token: string;
  initial: DeliveryPageState;
}) {
  const router = useRouter();
  const [result, formAction, pending] = useActionState<ConfirmDeliveryState, FormData>(
    confirmDeliveryAction,
    undefined,
  );

  useEffect(() => {
    if (result) router.refresh();
  }, [result, router]);

  const { summary } = initial;
  const confirmedAt =
    initial.state === "confirmed"
      ? summary.confirmed_at
      : result?.ok
        ? result.confirmedAt
        : null;
  const isConfirmed = Boolean(confirmedAt);

  return (
    <main className="min-h-dvh bg-cream px-4 py-6 sm:py-10">
      <div className="mx-auto w-full max-w-md">
        <header className="flex items-center justify-center gap-2">
          <span className="grid size-9 place-items-center rounded-full bg-orange text-white">
            <Bike className="size-5" />
          </span>
          <span className="font-display text-lg font-extrabold tracking-tight">
            Speed Repas
          </span>
        </header>

        <div className="mt-5 overflow-hidden rounded-3xl border border-line bg-white shadow-[0_18px_50px_-28px_rgba(30,20,10,0.35)]">
          <div className="border-b border-line/70 bg-cream/60 px-5 py-4 text-center">
            <p className="text-[10px] font-extrabold uppercase tracking-[0.18em] text-orange">
              Espace livreur
            </p>
            <h1 className="mt-1 font-display text-2xl font-extrabold tracking-[-0.04em]">
              {summary.order_number}
            </h1>
            <p className="mt-1 text-[11px] text-muted">Confirmation de livraison</p>
          </div>

          <div className="px-5 py-5">
            {isConfirmed ? (
              <div className="text-center">
                <span className="mx-auto grid size-16 place-items-center rounded-full bg-emerald-50 text-emerald-600">
                  <CheckCircle2 className="size-9" />
                </span>
                <h2 className="mt-3 font-display text-xl font-extrabold tracking-tight text-emerald-800">
                  Livraison confirmée
                </h2>
                <p className="mt-1.5 text-xs leading-relaxed text-muted">
                  {formatDateFr(confirmedAt as string)}
                </p>
                <p className="mt-3 text-[12px] leading-relaxed text-ink-soft">
                  Merci ! Le restaurant a été prévenu et la commande est maintenant
                  marquée comme livrée. Aucune autre action n&apos;est nécessaire.
                </p>
              </div>
            ) : initial.state === "expired" ? (
              <div className="text-center">
                <span className="mx-auto grid size-16 place-items-center rounded-full bg-amber-50 text-amber-700">
                  <Clock3 className="size-9" />
                </span>
                <h2 className="mt-3 font-display text-xl font-extrabold tracking-tight">
                  Lien expiré
                </h2>
                <p className="mt-1.5 text-[12px] leading-relaxed text-muted">
                  Ce lien de confirmation n&apos;est plus valable. Contactez le restaurant
                  pour qu&apos;il mette à jour la commande.
                </p>
              </div>
            ) : initial.state === "closed" ? (
              <div className="text-center">
                <span className="mx-auto grid size-16 place-items-center rounded-full bg-cream-deep text-muted">
                  <XCircle className="size-9" />
                </span>
                <h2 className="mt-3 font-display text-xl font-extrabold tracking-tight">
                  Livraison non confirmable
                </h2>
                <p className="mt-1.5 text-[12px] leading-relaxed text-muted">
                  Cette commande n&apos;est plus en cours de livraison ou a déjà été
                  clôturée. Contactez le restaurant si besoin.
                </p>
              </div>
            ) : (
              <div className="text-center">
                <span className="mx-auto grid size-16 place-items-center rounded-full bg-orange/10 text-orange">
                  <PackageCheck className="size-9" />
                </span>
                <h2 className="mt-3 font-display text-xl font-extrabold tracking-tight">
                  Commande en cours de livraison
                </h2>
                <p className="mt-1.5 text-[12px] leading-relaxed text-muted">
                  Remettez la commande au client, puis appuyez sur le bouton ci-dessous
                  pour prévenir le restaurant.
                </p>
              </div>
            )}

            <div className="mt-5 rounded-2xl border border-line bg-cream/40 p-3.5">
              <p className="text-[10px] font-extrabold uppercase tracking-wider text-muted">
                Résumé de la livraison
              </p>
              <dl className="mt-2.5 space-y-2 text-xs">
                <div className="flex items-start justify-between gap-3">
                  <dt className="text-muted">Client</dt>
                  <dd className="text-right font-bold">{summary.customer_name}</dd>
                </div>
                <div className="flex items-start justify-between gap-3">
                  <dt className="text-muted">Téléphone</dt>
                  <dd className="text-right font-bold">
                    <a
                      href={`tel:${summary.phone.replace(/[^\d+]/g, "")}`}
                      className="inline-flex items-center gap-1 text-orange"
                    >
                      <Phone className="size-3" />
                      {summary.phone}
                    </a>
                  </dd>
                </div>
                <div className="flex items-start justify-between gap-3">
                  <dt className="shrink-0 text-muted">Adresse</dt>
                  <dd className="text-right font-semibold">
                    <span className="inline-flex items-start gap-1">
                      <MapPin className="mt-0.5 size-3 shrink-0 text-orange" />
                      <span>
                        {summary.neighborhood}
                        {summary.address ? ` — ${summary.address}` : ""}
                      </span>
                    </span>
                  </dd>
                </div>
                {summary.notes ? (
                  <div className="flex items-start justify-between gap-3">
                    <dt className="shrink-0 text-muted">Instructions</dt>
                    <dd className="text-right font-semibold">{summary.notes}</dd>
                  </div>
                ) : null}
                <div className="flex items-start justify-between gap-3 border-t border-line/70 pt-2">
                  <dt className="text-muted">Articles</dt>
                  <dd className="text-right font-bold">
                    {summary.item_count} article{summary.item_count > 1 ? "s" : ""}
                  </dd>
                </div>
                <div className="flex items-start justify-between gap-3">
                  <dt className="text-muted">Montant total</dt>
                  <dd className="text-right font-extrabold">
                    {formatFcfa(summary.total_fcfa)}
                  </dd>
                </div>
              </dl>
            </div>

            {initial.state === "ready" && !isConfirmed ? (
              <>
                {result && !result.ok ? (
                  <p className="mt-4 flex items-start gap-1.5 rounded-xl border border-red-200 bg-red-50 px-3 py-2.5 text-[11.5px] font-semibold text-red-700">
                    <AlertTriangle className="mt-0.5 size-4 shrink-0" />
                    {result.error}
                  </p>
                ) : null}

                <form action={formAction} className="mt-4">
                  <input type="hidden" name="token" value={token} />
                  <button
                    type="submit"
                    disabled={pending}
                    className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-orange px-4 text-sm font-extrabold text-white transition hover:bg-orange-deep disabled:cursor-wait disabled:opacity-70"
                  >
                    {pending ? (
                      <Loader2 className="size-4 animate-spin" />
                    ) : (
                      <CheckCircle2 className="size-4" />
                    )}
                    {pending
                      ? "Confirmation en cours…"
                      : "Confirmer que la livraison est effectuée"}
                  </button>
                </form>

                <p className="mt-3 flex items-start gap-1.5 text-[10.5px] leading-relaxed text-muted">
                  <ShieldCheck className="mt-0.5 size-3.5 shrink-0 text-leaf" />
                  <span>
                    Confirmez uniquement après avoir remis la commande au client. Cette
                    action est définitive et enregistre la date et l&apos;heure de la
                    confirmation.
                  </span>
                </p>
              </>
            ) : null}
          </div>
        </div>

        <p className="mt-4 text-center text-[10px] leading-relaxed text-muted">
          Lien personnel envoyé au livreur pour cette commande. Ne le partagez pas.
        </p>
      </div>
    </main>
  );
}
