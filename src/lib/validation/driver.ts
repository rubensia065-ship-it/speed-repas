import { z } from "zod";
import { normalizeWhatsAppNumber } from "@/lib/whatsapp";

const internationalPhone = /^(\+|00)[0-9][0-9\s.-]{7,22}$/;

export const driverSchema = z
  .object({
    firstName: z
      .string()
      .trim()
      .min(2, "Indiquez le prénom du livreur.")
      .max(60, "Le prénom est trop long."),
    lastName: z
      .string()
      .trim()
      .min(2, "Indiquez le nom du livreur.")
      .max(60, "Le nom est trop long."),
    whatsappNumber: z
      .string()
      .trim()
      .regex(
        internationalPhone,
        "Indiquez le numéro WhatsApp avec l'indicatif du pays (ex. +226 70 11 22 33).",
      )
      .refine((value) => {
        const digits = value.replace(/\D/g, "");
        const withoutPrefix = digits.startsWith("00") ? digits.slice(2) : digits;
        return withoutPrefix.length >= 8 && withoutPrefix.length <= 15;
      }, "Le numéro WhatsApp est invalide."),
    identityType: z
      .string()
      .trim()
      .min(2, "Précisez le type de pièce d'identité.")
      .max(40, "Le type de pièce est trop long."),
    identityNumber: z
      .string()
      .trim()
      .min(3, "Indiquez le numéro de la pièce d'identité.")
      .max(60, "Le numéro de pièce est trop long."),
    identityNotes: z
      .string()
      .trim()
      .max(300, "Les notes d'identité sont trop longues.")
      .default(""),
    isActive: z.boolean(),
  })
  .transform((value) => ({
    ...value,
    whatsappNumber: normalizeWhatsAppNumber(value.whatsappNumber),
    identityNotes: value.identityNotes || "",
  }));

export type DriverFormValues = z.input<typeof driverSchema>;
