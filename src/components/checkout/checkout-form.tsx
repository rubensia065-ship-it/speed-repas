"use client";

// Le profil est stocké dans le navigateur : il est chargé après le montage pour
// éviter toute divergence d'hydratation.
/* eslint-disable react-hooks/set-state-in-effect */

import { useEffect, useMemo, useState } from "react";
import dynamic from "next/dynamic";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Bike,
  Check,
  CircleCheck,
  Clock3,
  ExternalLink,
  Loader2,
  LocateFixed,
  MapPin,
  ShoppingBag,
  Store,
  X,
} from "lucide-react";
import { useCart } from "@/components/cart/cart-provider";
import { formatFcfa } from "@/lib/format";
import { saveOrder } from "@/lib/customer-orders";
import { getCustomerProfile, saveCustomerProfile } from "@/lib/customer-profile";
import type { DeliveryZone } from "@/lib/types";

const LocationPicker = dynamic(
  () => import("@/components/checkout/location-picker").then((mod) => mod.LocationPicker),
  {
    ssr: false,
    loading: () => <div className="skeleton h-64 w-full rounded-2xl sm:h-72" />,
  },
);

type FieldErrors = Record<string, string>;
type GeoPoint = { lat: number; lng: number; accuracy: number | null };
type GeoStatus = "idle" | "locating" | "ready" | "confirmed" | "error";


export function CheckoutForm({
  zones,
  defaultDeliveryFee,
  freeDeliveryThreshold,
  restaurantAddress,
}: {
  zones: DeliveryZone[];
  defaultDeliveryFee: number;
  freeDeliveryThreshold: number;
  restaurantAddress: string;
}) {
  const { lines, subtotal, mounted, clear } = useCart();
  const router = useRouter();
  const [fulfillment, setFulfillment] = useState<"delivery" | "pickup">("delivery");
  const [customerName, setCustomerName] = useState("");
  const [phone, setPhone] = useState("");
  const [neighborhood, setNeighborhood] = useState(zones[0]?.name ?? "");
  const [address, setAddress] = useState("");
  const [notes, setNotes] = useState("");
  const [errors, setErrors] = useState<FieldErrors>({});
  const [globalError, setGlobalError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [geoPoint, setGeoPoint] = useState<GeoPoint | null>(null);
  const [geoStatus, setGeoStatus] = useState<GeoStatus>("idle");
  const [geoMessage, setGeoMessage] = useState("");
  const [recenterKey, setRecenterKey] = useState(0);

  useEffect(() => {
    const profile = getCustomerProfile();
    if (profile.name) setCustomerName(profile.name);
    if (profile.phone) setPhone(profile.phone);
    if (profile.address) setAddress(profile.address);
    const zoneExists = zones.some((item) => item.name === profile.neighborhood);
    if (zoneExists) setNeighborhood(profile.neighborhood);
  }, [zones]);

  const zone = zones.find((item) => item.name === neighborhood);
  const deliveryFee = useMemo(() => {
    if (fulfillment === "pickup") return 0;
    if (freeDeliveryThreshold > 0 && subtotal >= freeDeliveryThreshold) return 0;
    return zone?.fee_fcfa ?? defaultDeliveryFee;
  }, [defaultDeliveryFee, freeDeliveryThreshold, fulfillment, subtotal, zone]);
  const total = subtotal + deliveryFee;

  function requestLocation() {
    if (typeof navigator === "undefined" || !("geolocation" in navigator)) {
      setGeoStatus("error");
      setGeoMessage(
        "La géolocalisation n'est pas disponible sur cet appareil. Saisissez votre adresse manuellement.",
      );
      return;
    }
    setGeoStatus("locating");
    setGeoMessage("");
    navigator.geolocation.getCurrentPosition(
      (result) => {
        setGeoPoint({
          lat: result.coords.latitude,
          lng: result.coords.longitude,
          accuracy: Number.isFinite(result.coords.accuracy)
            ? Math.round(result.coords.accuracy)
            : null,
        });
        setGeoStatus("ready");
        setRecenterKey((value) => value + 1);
      },
      (error) => {
        setGeoStatus("error");
        if (error.code === error.PERMISSION_DENIED) {
          setGeoMessage(
            "Vous avez refusé l'accès à votre position. Vous pouvez continuer avec votre adresse manuelle.",
          );
        } else if (error.code === error.POSITION_UNAVAILABLE) {
          setGeoMessage(
            "Votre position est momentanément indisponible. Réessayez ou saisissez votre adresse.",
          );
        } else {
          setGeoMessage(
            "La localisation a pris trop de temps. Réessayez ou saisissez votre adresse.",
          );
        }
      },
      { enableHighAccuracy: true, timeout: 12_000, maximumAge: 0 },
    );
  }

  function updateMapPosition(position: { lat: number; lng: number }) {
    setGeoPoint({ lat: position.lat, lng: position.lng, accuracy: null });
    setGeoStatus("ready");
    setGeoMessage("");
  }

  function confirmLocation() {
    if (!geoPoint) return;
    setGeoStatus("confirmed");
  }

  function clearLocation() {
    setGeoPoint(null);
    setGeoStatus("idle");
    setGeoMessage("");
  }

  function validate() {
    const next: FieldErrors = {};
    if (customerName.trim().length < 2) next.customerName = "Indiquez votre nom.";
    if (!/^\+?[0-9][0-9\s.-]{7,19}$/.test(phone.trim())) {
      next.phone = "Indiquez un numéro valide (8 chiffres minimum).";
    }
    if (fulfillment === "delivery") {
      if (!neighborhood) next.neighborhood = "Choisissez votre quartier.";
      if (address.trim().length < 5) next.address = "Précisez une adresse de livraison.";
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setGlobalError("");
    if (!validate()) return;
    if (!lines.length) {
      setGlobalError("Votre panier est vide.");
      return;
    }
    setSubmitting(true);
    try {
      const response = await fetch("/api/orders", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          customerName: customerName.trim(),
          phone: phone.trim(),
          neighborhood: fulfillment === "pickup" ? "Retrait sur place" : neighborhood,
          address: fulfillment === "pickup" ? "" : address.trim(),
          notes: notes.trim(),
          fulfillment,
          latitude: fulfillment === "delivery" && geoStatus === "confirmed" ? geoPoint?.lat ?? null : null,
          longitude:
            fulfillment === "delivery" && geoStatus === "confirmed" ? geoPoint?.lng ?? null : null,
          items: lines.map((line) => ({
            productId: line.productId,
            quantity: line.quantity,
            optionValueIds: line.options.map((option) => option.valueId),
          })),
        }),
      });
      const data = (await response.json()) as {
        error?: string;
        issues?: Record<string, string[]>;
        trackingToken?: string;
        orderNumber?: string;
        totalFcfa?: number;
      };
      if (!response.ok) {
        if (data.issues) {
          setErrors(
            Object.fromEntries(
              Object.entries(data.issues).map(([key, value]) => [key, value[0]]),
            ),
          );
        }
        throw new Error(data.error ?? "Impossible d'enregistrer la commande.");
      }
      if (!data.trackingToken || !data.orderNumber) {
        throw new Error("Réponse inattendue du serveur.");
      }
      saveOrder({
        token: data.trackingToken,
        orderNumber: data.orderNumber,
        createdAt: new Date().toISOString(),
        totalFcfa: data.totalFcfa,
      });
      saveCustomerProfile({
        name: customerName.trim(),
        phone: phone.trim(),
        address: fulfillment === "pickup" ? "" : address.trim(),
        neighborhood: fulfillment === "pickup" ? "Retrait sur place" : neighborhood,
      });
      if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") {
        try {
          navigator.vibrate([40, 60, 40]);
        } catch {
          // Retour haptique indisponible (iOS).
        }
      }
      clear();
      router.push(`/commande/${data.trackingToken}`);
    } catch (error) {
      setGlobalError(error instanceof Error ? error.message : "Une erreur est survenue.");
      setSubmitting(false);
    }
  }

  if (!mounted) {
    return (
      <div className="mt-6 grid gap-4 lg:grid-cols-[1.2fr_0.8fr]">
        <div className="skeleton h-[32rem] rounded-3xl" />
        <div className="skeleton h-[22rem] rounded-3xl" />
      </div>
    );
  }

  if (!lines.length) {
    return (
      <div className="mt-8 flex flex-col items-center justify-center rounded-[2rem] border border-dashed border-line bg-white/60 px-6 py-20 text-center">
        <span className="grid size-16 place-items-center rounded-full bg-cream-deep text-orange">
          <ShoppingBag className="size-7" />
        </span>
        <h2 className="mt-4 font-display text-xl font-extrabold">Votre panier est vide</h2>
        <p className="mt-1 max-w-sm text-sm text-muted">
          Ajoutez des plats au panier avant de passer commande.
        </p>
        <Link
          href="/menu"
          className="mt-5 rounded-full bg-orange px-5 py-3 text-sm font-bold text-white transition hover:bg-orange-deep"
        >
          Voir le menu
        </Link>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="mt-6 grid items-start gap-5 lg:grid-cols-[1.15fr_0.85fr] lg:gap-8">
      <div className="space-y-4">
        <section className="rounded-[1.5rem] border border-line bg-white/70 p-4 sm:p-5">
          <h2 className="font-display text-lg font-extrabold tracking-tight">
            Mode de réception
          </h2>
          <div className="mt-3 grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => setFulfillment("delivery")}
              aria-pressed={fulfillment === "delivery"}
              className={`relative rounded-2xl border p-3.5 text-left transition ${
                fulfillment === "delivery"
                  ? "border-orange bg-orange/[0.06] ring-1 ring-orange/30"
                  : "border-line bg-white hover:border-orange/30"
              }`}
            >
              <Bike className="size-5 text-orange" />
              <p className="mt-2 text-sm font-bold">Livraison</p>
              <p className="mt-0.5 text-[11px] leading-snug text-muted">
                À votre adresse, à Ouagadougou.
              </p>
              {fulfillment === "delivery" ? (
                <Check className="absolute right-3 top-3 size-4 text-orange" />
              ) : null}
            </button>
            <button
              type="button"
              onClick={() => setFulfillment("pickup")}
              aria-pressed={fulfillment === "pickup"}
              className={`relative rounded-2xl border p-3.5 text-left transition ${
                fulfillment === "pickup"
                  ? "border-orange bg-orange/[0.06] ring-1 ring-orange/30"
                  : "border-line bg-white hover:border-orange/30"
              }`}
            >
              <Store className="size-5 text-orange" />
              <p className="mt-2 text-sm font-bold">Retrait sur place</p>
              <p className="mt-0.5 text-[11px] leading-snug text-muted">
                Sans frais de livraison.
              </p>
              {fulfillment === "pickup" ? (
                <Check className="absolute right-3 top-3 size-4 text-orange" />
              ) : null}
            </button>
          </div>
          {fulfillment === "pickup" ? (
            <p className="mt-3 flex items-start gap-2 rounded-xl bg-cream px-3 py-2.5 text-[11.5px] text-muted">
              <MapPin className="mt-0.5 size-3.5 shrink-0 text-orange" />
              Retrait à : {restaurantAddress || "Ouagadougou, Burkina Faso"}
            </p>
          ) : null}
        </section>

        <section className="rounded-[1.5rem] border border-line bg-white/70 p-4 sm:p-5">
          <h2 className="font-display text-lg font-extrabold tracking-tight">
            Vos coordonnées
          </h2>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <Field
              label="Nom du client"
              value={customerName}
              onChange={setCustomerName}
              placeholder="Ex. Awa Traoré"
              autoComplete="name"
              autoCapitalize="words"
              enterKeyHint="next"
              error={errors.customerName}
              required
            />
            <Field
              label="Numéro de téléphone"
              value={phone}
              onChange={setPhone}
              placeholder="+226 70 00 00 00"
              type="tel"
              autoComplete="tel"
              inputMode="tel"
              enterKeyHint="next"
              error={errors.phone}
              required
            />
            {fulfillment === "delivery" ? (
              <>
                <label className="block">
                  <span className="mb-1.5 block text-xs font-bold">Quartier</span>
                  <select
                    value={neighborhood}
                    onChange={(event) => setNeighborhood(event.target.value)}
                    className="h-12 w-full cursor-pointer rounded-xl border border-line bg-white px-3.5 outline-none focus:border-orange/50 focus:ring-4 focus:ring-orange/10 sm:h-11 sm:text-sm"
                  >
                    {zones.map((item) => (
                      <option key={item.id} value={item.name}>
                        {item.name} — {formatFcfa(item.fee_fcfa)}
                      </option>
                    ))}
                  </select>
                  {errors.neighborhood ? (
                    <p className="mt-1 text-[11px] font-semibold text-red-600">
                      {errors.neighborhood}
                    </p>
                  ) : null}
                </label>
                <Field
                  label="Adresse de livraison"
                  value={address}
                  onChange={setAddress}
                  placeholder="Rue, secteur, repère…"
                  autoComplete="street-address"
                  autoCapitalize="words"
                  enterKeyHint="next"
                  error={errors.address}
                  required
                />
              </>
            ) : null}
            <div className="sm:col-span-2">
              <label className="block">
                <span className="mb-1.5 block text-xs font-bold">
                  Indications complémentaires{" "}
                  <span className="font-medium text-muted">(facultatif)</span>
                </span>
                <textarea
                  value={notes}
                  onChange={(event) => setNotes(event.target.value)}
                  placeholder="Un repère pour vous trouver, une porte, un étage…"
                  rows={3}
                  maxLength={500}
                  enterKeyHint="done"
                  className="w-full resize-none rounded-xl border border-line bg-white px-3.5 py-3 outline-none transition focus:border-orange/50 focus:ring-4 focus:ring-orange/10 sm:py-2.5 sm:text-sm"
                />
              </label>
            </div>
          </div>
        </section>

        {fulfillment === "delivery" ? (
          <section className="rounded-[1.5rem] border border-line bg-white/70 p-4 sm:p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="flex items-center gap-2 font-display text-lg font-extrabold tracking-tight">
                  <MapPin className="size-4 text-orange" />
                  Position GPS
                  <span className="rounded-full bg-cream-deep px-2 py-0.5 text-[10px] font-bold text-muted">
                    facultatif
                  </span>
                </h2>
                <p className="mt-1 text-[11.5px] leading-relaxed text-muted">
                  Partagez votre position pour aider le livreur à vous trouver plus vite.
                  Rien n&apos;est envoyé sans votre accord, et votre adresse écrite ci-dessus
                  reste toujours utilisée.
                </p>
              </div>
              {!geoPoint ? (
                <button
                  type="button"
                  onClick={requestLocation}
                  disabled={geoStatus === "locating"}
                  className="inline-flex h-10 items-center gap-2 rounded-full bg-orange px-4 text-xs font-bold text-white transition hover:bg-orange-deep disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {geoStatus === "locating" ? (
                    <Loader2 className="size-4 animate-spin" />
                  ) : (
                    <LocateFixed className="size-4" />
                  )}
                  {geoStatus === "locating" ? "Localisation…" : "Partager ma position"}
                </button>
              ) : null}
            </div>

            {geoMessage ? (
              <p className="mt-3 flex items-start gap-2 rounded-xl bg-red-50 px-3 py-2.5 text-[11.5px] font-medium text-red-700">
                <X className="mt-0.5 size-3.5 shrink-0" />
                {geoMessage}
              </p>
            ) : null}

            {geoPoint ? (
              <div className="mt-3 space-y-3">
                <LocationPicker
                  position={geoPoint}
                  recenterKey={recenterKey}
                  onPositionChange={updateMapPosition}
                />
                <div className="flex flex-wrap items-center gap-2">
                  {geoStatus === "confirmed" ? (
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-leaf/10 px-3 py-1.5 text-[11px] font-bold text-leaf">
                      <CircleCheck className="size-3.5" />
                      Position confirmée
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={confirmLocation}
                      className="inline-flex h-9 items-center gap-1.5 rounded-full bg-ink px-4 text-[11px] font-bold text-white transition hover:bg-ink/90"
                    >
                      <Check className="size-3.5" /> Confirmer ma position
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setRecenterKey((value) => value + 1)}
                    className="inline-flex h-9 items-center gap-1.5 rounded-full border border-line bg-white px-3.5 text-[11px] font-bold transition hover:border-orange/30 hover:text-orange"
                  >
                    <LocateFixed className="size-3.5" /> Recentrer
                  </button>
                  <button
                    type="button"
                    onClick={requestLocation}
                    className="inline-flex h-9 items-center gap-1.5 rounded-full border border-line bg-white px-3.5 text-[11px] font-bold transition hover:border-orange/30 hover:text-orange"
                  >
                    Ma position actuelle
                  </button>
                  <button
                    type="button"
                    onClick={clearLocation}
                    className="inline-flex h-9 items-center gap-1.5 rounded-full px-3 text-[11px] font-bold text-muted transition hover:text-red-600"
                  >
                    <X className="size-3.5" /> Retirer
                  </button>
                </div>
                <p className="text-[10.5px] text-muted">
                  Déplacez le marqueur ou touchez la carte pour ajuster précisément
                  l&apos;emplacement de livraison.
                  {geoPoint.accuracy ? ` Précision : ±${geoPoint.accuracy} m.` : ""}
                </p>
                <a
                  href={`https://www.openstreetmap.org/?mlat=${geoPoint.lat}&mlon=${geoPoint.lng}#map=18/${geoPoint.lat}/${geoPoint.lng}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-[10.5px] font-bold text-orange hover:underline"
                >
                  <ExternalLink className="size-3" /> Voir sur la carte
                </a>
              </div>
            ) : null}
          </section>
        ) : null}

        <Link
          href="/menu"
          className="inline-flex min-h-11 items-center gap-1.5 text-sm font-bold text-muted transition hover:text-orange sm:text-xs"
        >
          <ArrowLeft className="size-4" /> Continuer mes achats
        </Link>
      </div>

      <aside className="rounded-[1.5rem] border border-line bg-[#fffdf9] p-4 shadow-card sm:p-5 lg:sticky lg:top-28">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-lg font-extrabold tracking-tight">Récapitulatif</h2>
          <span className="rounded-full bg-cream-deep px-2.5 py-1 text-[10px] font-bold text-muted">
            {lines.reduce((sum, line) => sum + line.quantity, 0)} article
            {lines.reduce((sum, line) => sum + line.quantity, 0) > 1 ? "s" : ""}
          </span>
        </div>

        <ul className="mt-3 max-h-64 space-y-2.5 overflow-y-auto pr-1">
          {lines.map((line) => (
            <li key={line.key} className="flex gap-2.5">
              <div className="relative size-12 shrink-0 overflow-hidden rounded-lg bg-cream-deep">
                {line.imageUrl ? (
                  <Image src={line.imageUrl} alt="" fill sizes="48px" className="object-cover" />
                ) : null}
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-bold">
                  {line.quantity} × {line.name}
                </p>
                {line.options.length ? (
                  <p className="truncate text-[10px] text-muted">
                    {line.options.map((option) => option.valueName).join(" · ")}
                  </p>
                ) : null}
              </div>
              <p className="shrink-0 text-xs font-bold">
                {formatFcfa(line.unitPriceFcfa * line.quantity)}
              </p>
            </li>
          ))}
        </ul>

        <dl className="mt-4 space-y-2 border-t border-line pt-3 text-sm">
          <div className="flex justify-between">
            <dt className="text-muted">Sous-total</dt>
            <dd className="font-semibold">{formatFcfa(subtotal)}</dd>
          </div>
          <div className="flex justify-between">
            <dt className="text-muted">
              {fulfillment === "pickup" ? "Retrait" : "Livraison"}
            </dt>
            <dd className="font-semibold">
              {deliveryFee === 0 ? <span className="text-leaf">Offerte</span> : formatFcfa(deliveryFee)}
            </dd>
          </div>
          <div className="flex items-center justify-between border-t border-line pt-2.5">
            <dt className="font-bold">Total à payer</dt>
            <dd className="font-display text-xl font-extrabold">{formatFcfa(total)}</dd>
          </div>
        </dl>

        {freeDeliveryThreshold > 0 && subtotal < freeDeliveryThreshold && fulfillment === "delivery" ? (
          <p className="mt-2 rounded-xl bg-cream px-3 py-2 text-[10.5px] leading-relaxed text-muted">
            Plus que {formatFcfa(freeDeliveryThreshold - subtotal)} pour bénéficier de la
            livraison offerte.
          </p>
        ) : null}

        {globalError ? (
          <p role="alert" className="mt-3 rounded-xl border border-red-200 bg-red-50 px-3 py-2.5 text-xs font-semibold text-red-700">
            {globalError}
          </p>
        ) : null}

        <button
          type="submit"
          disabled={submitting}
          className="mt-4 flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-orange text-sm font-bold text-white shadow-[0_14px_28px_-14px_rgba(240,90,40,0.9)] transition hover:bg-orange-deep disabled:cursor-wait disabled:opacity-70"
        >
          {submitting ? (
            <>
              <Loader2 className="size-4 animate-spin" /> Enregistrement…
            </>
          ) : (
            <>
              Confirmer la commande
              <Check className="size-4" />
            </>
          )}
        </button>
        <p className="mt-2.5 flex items-start gap-1.5 text-[10px] leading-relaxed text-muted">
          <Clock3 className="mt-0.5 size-3 shrink-0" />
          Votre commande est enregistrée immédiatement. Vous pourrez suivre son statut
          depuis la page de confirmation.
        </p>
      </aside>
    </form>
  );
}

function Field({
  label,
  value,
  onChange,
  placeholder,
  type = "text",
  autoComplete,
  autoCapitalize,
  enterKeyHint,
  inputMode,
  error,
  required,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  type?: string;
  autoComplete?: string;
  autoCapitalize?: "off" | "none" | "sentences" | "words" | "characters";
  enterKeyHint?: "enter" | "done" | "go" | "next" | "previous" | "search" | "send";
  inputMode?: "text" | "tel" | "email";
  error?: string;
  required?: boolean;
}) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-xs font-bold">
        {label} {required ? <span className="text-orange">*</span> : null}
      </span>
      <input
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        type={type}
        autoComplete={autoComplete}
        autoCapitalize={autoCapitalize}
        enterKeyHint={enterKeyHint}
        inputMode={inputMode}
        className={`h-12 w-full rounded-xl border bg-white px-3.5 text-base outline-none transition focus:ring-4 sm:h-11 sm:text-sm ${
          error
            ? "border-red-300 focus:border-red-400 focus:ring-red-100"
            : "border-line focus:border-orange/50 focus:ring-orange/10"
        }`}
      />
      {error ? <p className="mt-1 text-[11px] font-semibold text-red-600">{error}</p> : null}
    </label>
  );
}
