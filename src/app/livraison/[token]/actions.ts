"use server";

import { revalidatePath } from "next/cache";
import { confirmDelivery } from "@/lib/data/delivery-confirmation";

export type ConfirmDeliveryState =
  | { ok: true; confirmedAt: string; orderNumber: string }
  | { ok: false; error: string }
  | undefined;

/**
 * Action serveur appelée uniquement à la soumission du bouton de confirmation.
 * Le jeton est relu dans le formulaire puis validé côté serveur (statut, expiration,
 * commande déjà confirmée). Un simple GET sur la page n'appelle jamais cette action.
 */
export async function confirmDeliveryAction(
  _prev: ConfirmDeliveryState,
  formData: FormData,
): Promise<ConfirmDeliveryState> {
  const token = String(formData.get("token") ?? "");

  try {
    const result = await confirmDelivery(token);
    if (!result.ok) {
      return { ok: false, error: result.error };
    }

    revalidatePath("/admin/commandes");
    revalidatePath("/admin/livreurs");
    revalidatePath("/admin");
    revalidatePath(`/livraison/${token}`);
    return result;
  } catch {
    return {
      ok: false,
      error: "La confirmation a échoué. Vérifiez votre connexion puis réessayez.",
    };
  }
}
