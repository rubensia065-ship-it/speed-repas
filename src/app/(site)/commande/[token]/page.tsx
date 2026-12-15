import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { OrderTracker } from "@/components/orders/order-tracker";
import { getOrderByToken } from "@/lib/data/orders";

export const metadata: Metadata = {
  title: "Suivi de commande",
  robots: { index: false, follow: false },
};

type Params = Promise<{ token: string }>;

export default async function OrderConfirmationPage({ params }: { params: Params }) {
  const { token } = await params;
  const order = await getOrderByToken(token, { includeEvents: true });
  if (!order) notFound();

  return <OrderTracker initialOrder={order} token={token} />;
}
