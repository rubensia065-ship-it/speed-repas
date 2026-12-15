import { z } from "zod";

export const orderItemSchema = z.object({
  productId: z.string().uuid(),
  quantity: z.number().int().min(1).max(20),
  optionValueIds: z.array(z.string().uuid()).max(12).default([]),
});

export const orderSchema = z
  .object({
    customerName: z
      .string()
      .trim()
      .min(2, "Indiquez votre nom complet.")
      .max(120, "Le nom est trop long."),
    phone: z
      .string()
      .trim()
      .regex(
        /^\+?[0-9][0-9\s.-]{7,19}$/,
        "Indiquez un numéro de téléphone valide.",
      ),
    neighborhood: z
      .string()
      .trim()
      .min(2, "Sélectionnez votre quartier.")
      .max(120),
    address: z.string().trim().max(240).default(""),
    notes: z.string().trim().max(500).default(""),
    fulfillment: z.enum(["delivery", "pickup"]),
    latitude: z.number().finite().min(-90).max(90).nullable().optional(),
    longitude: z.number().finite().min(-180).max(180).nullable().optional(),
    items: z
      .array(orderItemSchema)
      .min(1, "Votre panier est vide.")
      .max(40, "Trop d'articles dans une même commande."),
  })
  .superRefine((value, ctx) => {
    if (value.fulfillment === "delivery" && value.address.length < 5) {
      ctx.addIssue({
        code: "custom",
        path: ["address"],
        message: "Précisez une adresse de livraison.",
      });
    }

    const hasLatitude = typeof value.latitude === "number";
    const hasLongitude = typeof value.longitude === "number";
    if (hasLatitude !== hasLongitude) {
      ctx.addIssue({
        code: "custom",
        path: ["latitude"],
        message: "La position GPS est incomplète.",
      });
    }
  });

export type OrderInput = z.infer<typeof orderSchema>;
