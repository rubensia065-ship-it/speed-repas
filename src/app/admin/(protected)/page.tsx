import Link from "next/link";
import {
  ArrowRight,
  ArrowUpRight,
  CheckCircle2,
  Clock3,
  Package,
  Plus,
  ReceiptText,
  TrendingUp,
  UtensilsCrossed,
} from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { getAdminCategories, getAdminProducts } from "@/lib/data/admin";
import { getAdminOrders } from "@/lib/data/orders";
import { formatDateFr, formatFcfa } from "@/lib/format";
import { ORDER_STATUS_LABELS, ORDER_STATUS_STYLES } from "@/lib/order-status";

function startOfToday() {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
}

export default async function AdminDashboardPage() {
  await requireAdmin();
  const [orders, products, categories] = await Promise.all([
    getAdminOrders(),
    getAdminProducts(),
    getAdminCategories(),
  ]);

  const today = startOfToday();
  const validOrders = orders.filter((order) => order.status !== "cancelled");
  const todayOrders = validOrders.filter(
    (order) => new Date(order.created_at).getTime() >= today,
  );
  const pending = orders.filter((order) =>
    ["pending", "accepted", "preparing", "ready", "delivering"].includes(order.status),
  );
  const revenue = todayOrders.reduce((sum, order) => sum + order.total_fcfa, 0);
  const average = todayOrders.length ? revenue / todayOrders.length : 0;

  const productCounts = new Map<string, number>();
  for (const order of validOrders) {
    for (const item of order.items) {
      productCounts.set(item.product_name, (productCounts.get(item.product_name) ?? 0) + item.quantity);
    }
  }
  const topProducts = [...productCounts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 4);
  const maxCount = topProducts[0]?.[1] ?? 1;

  const stats = [
    {
      label: "Commandes en cours",
      value: String(pending.length),
      hint: pending.length ? "À suivre aujourd'hui" : "Tout est à jour",
      icon: Clock3,
      tone: "bg-amber/15 text-[#9a6a0d]",
    },
    {
      label: "Commandes du jour",
      value: String(todayOrders.length),
      hint: `${orders.length} au total`,
      icon: ReceiptText,
      tone: "bg-orange/10 text-orange",
    },
    {
      label: "Recettes du jour",
      value: formatFcfa(revenue),
      hint: `Panier moyen ${formatFcfa(average)}`,
      icon: TrendingUp,
      tone: "bg-leaf/10 text-leaf",
    },
    {
      label: "Produits publiés",
      value: String(products.filter((product) => product.is_available).length),
      hint: `${categories.length} catégories`,
      icon: Package,
      tone: "bg-sky-100 text-sky-700",
    },
  ];

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-[10px] font-extrabold uppercase tracking-[0.18em] text-orange">
            Vue d&apos;ensemble
          </p>
          <h1 className="mt-1.5 font-display text-[1.8rem] font-extrabold leading-none tracking-[-0.05em] sm:text-[2.2rem]">
            Tableau de bord
          </h1>
          <p className="mt-1.5 text-xs text-muted">
            Les chiffres de votre restaurant, en direct depuis la base de données.
          </p>
        </div>
        <div className="flex gap-2">
          <Link
            href="/admin/produits/nouveau"
            className="inline-flex h-10 items-center gap-1.5 rounded-full bg-ink px-4 text-xs font-bold text-cream transition hover:bg-orange"
          >
            <Plus className="size-3.5" /> Produit
          </Link>
          <Link
            href="/admin/commandes"
            className="inline-flex h-10 items-center gap-1.5 rounded-full border border-line bg-white px-4 text-xs font-bold transition hover:border-orange/30 hover:text-orange"
          >
            Commandes <ArrowUpRight className="size-3.5" />
          </Link>
        </div>
      </div>

      <div className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {stats.map((stat) => {
          const Icon = stat.icon;
          return (
            <div
              key={stat.label}
              className="rounded-2xl border border-line bg-white/80 p-3.5 shadow-[0_8px_24px_-20px_rgba(64,42,22,0.3)] sm:p-4"
            >
              <div className="flex items-start justify-between gap-2">
                <p className="text-[10.5px] font-bold uppercase tracking-wide text-muted">
                  {stat.label}
                </p>
                <span className={`grid size-8 shrink-0 place-items-center rounded-lg ${stat.tone}`}>
                  <Icon className="size-4" />
                </span>
              </div>
              <p className="mt-2.5 font-display text-xl font-extrabold tracking-tight sm:text-2xl">
                {stat.value}
              </p>
              <p className="mt-0.5 text-[10px] text-muted">{stat.hint}</p>
            </div>
          );
        })}
      </div>

      <div className="mt-5 grid gap-4 lg:grid-cols-[1.35fr_0.65fr]">
        <section className="rounded-2xl border border-line bg-white/80 p-4 sm:p-5">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-base font-extrabold tracking-tight">
                Dernières commandes
              </h2>
              <p className="text-[11px] text-muted">Mises à jour en temps réel côté admin.</p>
            </div>
            <Link
              href="/admin/commandes"
              className="inline-flex items-center gap-1 text-[11px] font-bold text-orange"
            >
              Tout voir <ArrowRight className="size-3" />
            </Link>
          </div>

          {orders.length ? (
            <ul className="mt-3 divide-y divide-line/70">
              {orders.slice(0, 6).map((order) => (
                <li key={order.id} className="flex items-center gap-3 py-2.5">
                  <span className="grid size-9 shrink-0 place-items-center rounded-full bg-cream-deep text-[10px] font-extrabold text-ink-soft">
                    {order.customer_name.slice(0, 2).toUpperCase()}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="flex items-center gap-2 text-xs font-bold">
                      {order.order_number}
                      <span
                        className={`inline-flex items-center gap-1 rounded-full border px-1.5 py-0.5 text-[9px] font-bold uppercase ${
                          ORDER_STATUS_STYLES[order.status]
                        }`}
                      >
                        {order.status === "delivered" ? (
                          <CheckCircle2 className="size-2.5" />
                        ) : null}
                        {ORDER_STATUS_LABELS[order.status]}
                      </span>
                    </p>
                    <p className="mt-0.5 truncate text-[10.5px] text-muted">
                      {order.customer_name} · {formatDateFr(order.created_at)}
                    </p>
                  </div>
                  <p className="shrink-0 text-xs font-extrabold">{formatFcfa(order.total_fcfa)}</p>
                </li>
              ))}
            </ul>
          ) : (
            <div className="mt-5 rounded-xl border border-dashed border-line bg-cream/50 px-4 py-8 text-center">
              <p className="text-sm font-bold">Aucune commande pour l&apos;instant</p>
              <p className="mt-1 text-[11px] text-muted">
                Les commandes envoyées depuis le site apparaîtront ici.
              </p>
            </div>
          )}
        </section>

        <section className="rounded-2xl border border-line bg-ink p-4 text-cream sm:p-5">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-base font-extrabold tracking-tight">
              Top produits
            </h2>
            <UtensilsCrossed className="size-4 text-amber" />
          </div>
          {topProducts.length ? (
            <ul className="mt-4 space-y-3">
              {topProducts.map(([name, count]) => (
                <li key={name}>
                  <div className="flex items-center justify-between gap-2 text-[11.5px]">
                    <span className="truncate font-semibold text-cream/85">{name}</span>
                    <span className="shrink-0 text-[10px] text-cream/50">{count} vendus</span>
                  </div>
                  <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-white/10">
                    <div
                      className="h-full rounded-full bg-amber"
                      style={{ width: `${Math.max(12, (count / maxCount) * 100)}%` }}
                    />
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-4 text-[11px] leading-relaxed text-cream/50">
              Les ventes apparaîtront ici dès les premières commandes.
            </p>
          )}
          <Link
            href="/admin/produits"
            className="mt-5 inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-2 text-[10.5px] font-bold text-cream transition hover:bg-white/15"
          >
            Gérer la carte <ArrowRight className="size-3" />
          </Link>
        </section>
      </div>
    </div>
  );
}
