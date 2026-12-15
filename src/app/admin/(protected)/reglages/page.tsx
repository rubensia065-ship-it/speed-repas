import type { Metadata } from "next";
import { SettingsForm } from "@/components/admin/settings-form";
import { requireAdmin } from "@/lib/auth";
import { getAdminDeliveryZones } from "@/lib/data/admin";
import { getStoreSettings } from "@/lib/data/catalog";

export const metadata: Metadata = { title: "Réglages" };

export default async function AdminSettingsPage() {
  await requireAdmin();
  const [settings, zones] = await Promise.all([
    getStoreSettings(),
    getAdminDeliveryZones(),
  ]);

  return (
    <div>
      <p className="text-[10px] font-extrabold uppercase tracking-[0.18em] text-orange">
        Configuration
      </p>
      <h1 className="mt-1.5 font-display text-[1.8rem] font-extrabold leading-none tracking-[-0.05em] sm:text-[2.2rem]">
        Réglages
      </h1>
      <p className="mt-1.5 text-xs text-muted">
        Coordonnées du restaurant, frais de livraison et quartiers desservis.
      </p>
      <SettingsForm settings={settings} zones={zones} />
    </div>
  );
}
