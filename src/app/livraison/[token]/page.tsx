import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { DeliveryConfirm } from "@/components/delivery/delivery-confirm";
import { getDeliveryConfirmation } from "@/lib/data/delivery-confirmation";

export const metadata: Metadata = {
  title: "Confirmation de livraison",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

type Params = Promise<{ token: string }>;

export default async function DeliveryConfirmationPage({
  params,
}: {
  params: Params;
}) {
  const { token } = await params;
  const state = await getDeliveryConfirmation(token);
  if (!state) notFound();

  return <DeliveryConfirm token={token} initial={state} />;
}
