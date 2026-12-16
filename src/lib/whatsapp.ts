import { formatFcfa } from "@/lib/format";
import type { DriverOption, Order } from "@/lib/types";

/** Durée de validité du lien de confirmation envoyé au livreur. */
export const DELIVERY_CONFIRMATION_VALIDITY_HOURS = 24;

/** Ligne de séparation visuelle, lisible sur téléphone. */
const DIVIDER = "━━━━━━━━━━━━━━━━";

/** Convertit un numéro international (+226… ou 00226…) en chiffres pour wa.me. */
export function normalizeWhatsAppNumber(raw: string): string {
  const trimmed = raw.trim();
  const withPlus = trimmed.startsWith("00") ? `+${trimmed.slice(2)}` : trimmed;
  const digits = withPlus.replace(/\D/g, "");
  return `+${digits}`;
}

export function whatsappDigits(raw: string): string {
  return normalizeWhatsAppNumber(raw).replace(/\D/g, "");
}

export function whatsappHref(number: string, message: string): string {
  // On utilise directement api.whatsapp.com : la redirection wa.me remplace les
  // emojis du message par des caractères « � ».
  return `https://api.whatsapp.com/send/?phone=${whatsappDigits(number)}&text=${encodeURIComponent(message)}`;
}

export function googleMapsPositionUrl(latitude: number, longitude: number): string {
  return `https://www.google.com/maps/search/?api=1&query=${latitude},${longitude}`;
}

/**
 * Construit le message WhatsApp envoyé au livreur. Le message ne contient que
 * les informations nécessaires à la livraison (jamais les données d'identité
 * du livreur). Les retours à la ligne sont conservés par l'encodage URL.
 */
export function buildDriverDispatchMessage(
  order: Order,
  driver: DriverOption,
  confirmationUrl: string,
): string {
  const lines = order.items.map((item) => {
    const options = item.options.length
      ? ` (${item.options.map((option) => option.value_name).join(", ")})`
      : "";
    return `• ${item.quantity} × ${item.product_name}${options}`;
  });

  const address = [order.neighborhood, order.address].filter(Boolean).join(" — ");
  const instructions = order.notes?.trim() || "Aucune indication particulière";
  const gps =
    order.delivery_latitude != null && order.delivery_longitude != null
      ? googleMapsPositionUrl(order.delivery_latitude, order.delivery_longitude)
      : "Position GPS non partagée par le client";

  return [
    "🚚 *SPEED REPAS — NOUVELLE LIVRAISON*",
    "",
    DIVIDER,
    "",
    `📦 *COMMANDE N° :* ${order.order_number}`,
    "",
    "👤 *INFORMATIONS CLIENT*",
    `Nom : ${order.customer_name}`,
    `Téléphone : ${order.phone}`,
    "",
    "📍 *ADRESSE DE LIVRAISON*",
    address || "Adresse non précisée",
    `🗺️ *Position GPS :* ${gps}`,
    `📝 *Instructions :* ${instructions}`,
    "",
    DIVIDER,
    "",
    "🍔 *DÉTAIL DE LA COMMANDE*",
    ...lines,
    "",
    `💰 *TOTAL : ${formatFcfa(order.total_fcfa)}*`,
    "",
    DIVIDER,
    "",
    "✅ *CONFIRMATION DE LIVRAISON*",
    "",
    `Bonjour ${driver.first_name}, une fois la commande remise au client, confirme la livraison en cliquant sur ce lien :`,
    "",
    "🔗 CONFIRMER LA LIVRAISON",
    `👉 ${confirmationUrl}`,
    "",
    `Lien personnel, valable ${DELIVERY_CONFIRMATION_VALIDITY_HOURS} h et à usage unique : ne le partagez pas.`,
    "",
    "Merci de travailler avec SPEED REPAS ! 🚀",
  ].join("\n");
}
