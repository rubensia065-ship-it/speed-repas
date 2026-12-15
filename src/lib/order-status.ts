import type { OrderStatus } from "@/lib/types";

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  pending: "En attente",
  accepted: "Acceptée",
  preparing: "En préparation",
  ready: "Prête",
  delivering: "En livraison",
  delivered: "Livrée",
  cancelled: "Annulée",
};

export const ORDER_STATUS_DESCRIPTIONS: Record<OrderStatus, string> = {
  pending: "Nous avons bien reçu votre commande. Elle attend la confirmation du restaurant.",
  accepted: "Votre commande a été acceptée par le restaurant.",
  preparing: "Votre repas est en cours de préparation.",
  ready: "Votre commande est prête et attend son livreur.",
  delivering: "Votre commande est en route vers vous.",
  delivered: "Votre commande a été livrée. Bon appétit !",
  cancelled: "Cette commande a été annulée. Contactez-nous si besoin.",
};

export const ORDER_STATUS_STYLES: Record<OrderStatus, string> = {
  pending: "bg-amber-100 text-amber-800 border-amber-200",
  accepted: "bg-sky-100 text-sky-800 border-sky-200",
  preparing: "bg-orange-100 text-orange-800 border-orange-200",
  ready: "bg-teal-100 text-teal-800 border-teal-200",
  delivering: "bg-violet-100 text-violet-800 border-violet-200",
  delivered: "bg-emerald-100 text-emerald-800 border-emerald-200",
  cancelled: "bg-red-100 text-red-800 border-red-200",
};

export const STATUS_FLOW: OrderStatus[] = [
  "pending",
  "accepted",
  "preparing",
  "ready",
  "delivering",
  "delivered",
];
