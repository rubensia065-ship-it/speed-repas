import type { Metadata } from "next";
import Link from "next/link";
import {
  Bike,
  CircleSlash,
  MessageCircle,
  Pencil,
  Phone,
  Power,
  PowerOff,
  ShieldCheck,
} from "lucide-react";
import { DriverForm } from "@/components/admin/driver-form";
import { ConfirmSubmitButton } from "@/components/admin/confirm-submit-button";
import { requireAdmin } from "@/lib/auth";
import { getAdminDrivers, driverFullName } from "@/lib/data/drivers";
import { getAdminOrders } from "@/lib/data/orders";
import {
  deleteDriverAction,
  toggleDriverAction,
} from "@/app/admin/(protected)/actions";

export const metadata: Metadata = { title: "Gestion des livreurs" };
export const dynamic = "force-dynamic";

type SearchParams = Promise<{
  edit?: string;
  saved?: string;
  deleted?: string;
  toggled?: string;
  error?: string;
}>;

function maskIdentity(value: string) {
  const clean = value.trim();
  if (clean.length <= 4) return "••••";
  return `${"•".repeat(Math.max(4, clean.length - 4))}${clean.slice(-4)}`;
}

export default async function AdminDriversPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  await requireAdmin();
  const params = await searchParams;
  const [drivers, orders] = await Promise.all([getAdminDrivers(), getAdminOrders()]);
  const editing = drivers.find((driver) => driver.id === params.edit);

  const activeCount = drivers.filter((driver) => driver.is_active).length;
  const toDispatch = orders.filter(
    (order) =>
      order.status === "delivering" &&
      order.fulfillment === "delivery" &&
      !order.dispatched_at,
  ).length;
  const deliveredByDriver = new Map<string, number>();
  for (const order of orders) {
    if (order.status === "delivered" && order.driver_name) {
      deliveredByDriver.set(order.driver_name, (deliveredByDriver.get(order.driver_name) ?? 0) + 1);
    }
  }

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-[10px] font-extrabold uppercase tracking-[0.18em] text-orange">
            Logistique
          </p>
          <h1 className="mt-1.5 font-display text-[1.8rem] font-extrabold leading-none tracking-[-0.05em] sm:text-[2.2rem]">
            Gestion des livreurs
          </h1>
          <p className="mt-1.5 max-w-xl text-xs leading-relaxed text-muted">
            Enregistrez vos livreurs et leur numéro WhatsApp. Lorsqu&apos;une commande passe
            en livraison, transmettez-la en un clic depuis la page Commandes.
          </p>
        </div>
        <Link
          href="/admin/commandes"
          className="inline-flex h-9 items-center gap-1.5 rounded-full bg-ink px-4 text-[11px] font-bold text-cream transition hover:bg-orange"
        >
          <Bike className="size-3.5" />
          Commandes à transmettre
          {toDispatch > 0 ? (
            <span className="rounded-full bg-amber px-1.5 py-0.5 text-[9px] font-extrabold text-ink">
              {toDispatch}
            </span>
          ) : null}
        </Link>
      </div>

      {params.saved ? (
        <p className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-semibold text-emerald-700">
          Livreur enregistré.
        </p>
      ) : null}
      {params.deleted ? (
        <p className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-semibold text-emerald-700">
          Livreur supprimé. Les commandes passées conservent son nom dans l&apos;historique.
        </p>
      ) : null}
      {params.toggled ? (
        <p className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-semibold text-emerald-700">
          Statut du livreur mis à jour.
        </p>
      ) : null}
      {params.error ? (
        <p className="mt-4 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-semibold text-red-700">
          L&apos;opération a échoué. Réessayez.
        </p>
      ) : null}

      <div className="mt-5 grid grid-cols-3 gap-2.5">
        <div className="rounded-2xl border border-line bg-white/80 p-3.5">
          <p className="text-[10px] font-bold uppercase tracking-wider text-muted">Livreurs</p>
          <p className="mt-1 font-display text-2xl font-extrabold">{drivers.length}</p>
        </div>
        <div className="rounded-2xl border border-line bg-white/80 p-3.5">
          <p className="text-[10px] font-bold uppercase tracking-wider text-muted">Actifs</p>
          <p className="mt-1 font-display text-2xl font-extrabold text-leaf">{activeCount}</p>
        </div>
        <div className="rounded-2xl border border-line bg-white/80 p-3.5">
          <p className="text-[10px] font-bold uppercase tracking-wider text-muted">
            À transmettre
          </p>
          <p className="mt-1 font-display text-2xl font-extrabold text-orange">{toDispatch}</p>
        </div>
      </div>

      <div className="mt-5 grid items-start gap-4 lg:grid-cols-[1.15fr_0.85fr]">
        <div className="overflow-hidden rounded-2xl border border-line bg-white/80">
          {drivers.length ? (
            <ul className="divide-y divide-line/70">
              {drivers.map((driver) => {
                const fullName = driverFullName(driver);
                return (
                  <li key={driver.id} className="p-3 sm:p-4">
                    <div className="flex items-start gap-3">
                      <span
                        className={`grid size-11 shrink-0 place-items-center rounded-full font-display text-sm font-extrabold ${
                          driver.is_active
                            ? "bg-orange/10 text-orange"
                            : "bg-cream-deep text-muted"
                        }`}
                        aria-hidden="true"
                      >
                        {driver.first_name.slice(0, 1)}
                        {driver.last_name.slice(0, 1)}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="flex flex-wrap items-center gap-1.5 text-sm font-bold">
                          {fullName}
                          {driver.is_active ? (
                            <span className="rounded-full bg-emerald-50 px-1.5 py-0.5 text-[8.5px] font-extrabold uppercase text-emerald-700">
                              Actif
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-0.5 rounded-full bg-red-50 px-1.5 py-0.5 text-[8.5px] font-extrabold uppercase text-red-600">
                              <CircleSlash className="size-2.5" /> Désactivé
                            </span>
                          )}
                        </p>
                        <p className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[10.5px] text-muted">
                          <span className="inline-flex items-center gap-1">
                            <Phone className="size-3 text-orange" />
                            {driver.whatsapp_number}
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <ShieldCheck className="size-3 text-orange" />
                            {driver.identity_type} · {maskIdentity(driver.identity_number)}
                          </span>
                        </p>
                        <p className="mt-1 text-[10px] text-muted">
                          {deliveredByDriver.get(fullName) ?? 0} commande
                          {(deliveredByDriver.get(fullName) ?? 0) > 1 ? "s" : ""} livrée
                          {(deliveredByDriver.get(fullName) ?? 0) > 1 ? "s" : ""}
                        </p>
                      </div>
                      <div className="flex shrink-0 items-center gap-0.5">
                        <a
                          href={`https://wa.me/${driver.whatsapp_number.replace(/\D/g, "")}`}
                          target="_blank"
                          rel="noreferrer"
                          aria-label={`Ouvrir WhatsApp pour ${fullName}`}
                          title="Ouvrir WhatsApp"
                          className="grid size-8 place-items-center rounded-lg text-muted transition hover:bg-emerald-50 hover:text-emerald-600"
                        >
                          <MessageCircle className="size-3.5" />
                        </a>
                        <form action={toggleDriverAction}>
                          <input type="hidden" name="id" value={driver.id} />
                          <input
                            type="hidden"
                            name="isActive"
                            value={driver.is_active ? "false" : "true"}
                          />
                          <button
                            type="submit"
                            aria-label={
                              driver.is_active
                                ? `Désactiver ${fullName}`
                                : `Activer ${fullName}`
                            }
                            title={driver.is_active ? "Désactiver" : "Activer"}
                            className="grid size-8 place-items-center rounded-lg text-muted transition hover:bg-cream-deep hover:text-ink"
                          >
                            {driver.is_active ? (
                              <PowerOff className="size-3.5" />
                            ) : (
                              <Power className="size-3.5" />
                            )}
                          </button>
                        </form>
                        <Link
                          href={`/admin/livreurs?edit=${driver.id}`}
                          aria-label={`Modifier ${fullName}`}
                          className="grid size-8 place-items-center rounded-lg text-muted transition hover:bg-cream-deep hover:text-ink"
                        >
                          <Pencil className="size-3.5" />
                        </Link>
                        <form action={deleteDriverAction}>
                          <input type="hidden" name="id" value={driver.id} />
                          <ConfirmSubmitButton
                            iconOnly
                            label={`Supprimer ${fullName}`}
                            message={`Supprimer le livreur « ${fullName} » ? Ses coordonnées seront effacées définitivement.`}
                          />
                        </form>
                      </div>
                    </div>
                    {driver.identity_notes ? (
                      <p className="mt-2 rounded-lg bg-cream px-2.5 py-1.5 text-[10.5px] leading-relaxed text-muted">
                        <span className="font-bold text-ink">Identité : </span>
                        {driver.identity_notes}
                      </p>
                    ) : null}
                  </li>
                );
              })}
            </ul>
          ) : (
            <div className="px-5 py-12 text-center">
              <Bike className="mx-auto size-7 text-orange" />
              <p className="mt-2 text-sm font-bold">Aucun livreur enregistré</p>
              <p className="mx-auto mt-1 max-w-xs text-[11px] leading-relaxed text-muted">
                Ajoutez votre premier livreur avec le formulaire ci-contre pour pouvoir lui
                transmettre des commandes sur WhatsApp.
              </p>
            </div>
          )}

          <div className="flex items-start gap-2 border-t border-line/70 bg-cream/50 px-4 py-3 text-[10.5px] leading-relaxed text-muted">
            <ShieldCheck className="mt-0.5 size-3.5 shrink-0 text-leaf" />
            <span>
              Les informations d&apos;identité des livreurs sont confidentielles : elles ne
              sont accessibles qu&apos;aux administrateurs connectés et ne figurent jamais
              dans les messages WhatsApp ni dans le suivi client.
            </span>
          </div>
        </div>

        <DriverForm key={editing?.id ?? "new"} driver={editing} />
      </div>
    </div>
  );
}
