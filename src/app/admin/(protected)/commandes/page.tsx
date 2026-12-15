import type { Metadata } from "next";
import { AdminOrders } from "@/components/admin/admin-orders";
import { requireAdmin } from "@/lib/auth";
import { getAdminOrders } from "@/lib/data/orders";
import { getDriverOptions } from "@/lib/data/drivers";

export const metadata: Metadata = { title: "Commandes" };
export const dynamic = "force-dynamic";

export default async function AdminOrdersPage() {
  await requireAdmin();
  const [orders, drivers] = await Promise.all([getAdminOrders(), getDriverOptions()]);

  return (
    <div>
      <p className="text-[10px] font-extrabold uppercase tracking-[0.18em] text-orange">
        Opérations
      </p>
      <h1 className="mt-1.5 font-display text-[1.8rem] font-extrabold leading-none tracking-[-0.05em] sm:text-[2.2rem]">
        Commandes
      </h1>
      <p className="mt-1.5 text-xs text-muted">
        Suivez et faites avancer chaque commande. Les nouvelles commandes sont détectées
        automatiquement.
      </p>
      <div className="mt-5">
        <AdminOrders initialOrders={orders} drivers={drivers} />
      </div>
    </div>
  );
}
