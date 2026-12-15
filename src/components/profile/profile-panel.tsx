"use client";

// Le profil et l'historique sont stockés dans le navigateur : chargement après
// le montage uniquement.
/* eslint-disable react-hooks/set-state-in-effect */

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Check,
  ClipboardList,
  MapPin,
  Phone,
  Trash2,
  UserRound,
} from "lucide-react";
import {
  getCustomerProfile,
  saveCustomerProfile,
  type CustomerProfile,
} from "@/lib/customer-profile";
import { getSavedOrders } from "@/lib/customer-orders";

const EMPTY: CustomerProfile = { name: "", phone: "", address: "", neighborhood: "" };

export function ProfilePanel() {
  const [profile, setProfile] = useState<CustomerProfile>(EMPTY);
  const [orderCount, setOrderCount] = useState(0);
  const [saved, setSaved] = useState(false);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setProfile(getCustomerProfile());
    setOrderCount(getSavedOrders().length);
    setMounted(true);
  }, []);

  function update(field: keyof CustomerProfile, value: string) {
    setProfile((current) => ({ ...current, [field]: value }));
    setSaved(false);
  }

  function submit(event: React.FormEvent) {
    event.preventDefault();
    saveCustomerProfile(profile);
    setSaved(true);
    window.setTimeout(() => setSaved(false), 2500);
  }

  function clearAll() {
    if (!window.confirm("Effacer vos informations et l'historique local de cet appareil ?")) return;
    window.localStorage.removeItem("speedrepas.profile.v1");
    window.localStorage.removeItem("speedrepas.orders.v1");
    window.localStorage.removeItem("speedrepas.notifications.seen.v1");
    setProfile(EMPTY);
    setOrderCount(0);
  }

  const initials = profile.name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");

  if (!mounted) {
    return <div className="skeleton mt-6 h-80 rounded-3xl" />;
  }

  return (
    <div className="mt-6 grid gap-4 lg:grid-cols-[0.9fr_1.1fr]">
      <aside className="rounded-[1.5rem] border border-line bg-white/70 p-5">
        <div className="flex items-center gap-3">
          <span className="grid size-14 place-items-center rounded-full bg-orange/10 font-display text-xl font-extrabold text-orange">
            {initials || <UserRound className="size-6" />}
          </span>
          <div>
            <p className="font-display text-lg font-extrabold">
              {profile.name || "Votre profil"}
            </p>
            <p className="text-xs text-muted">
              {profile.phone || "Informations enregistrées sur cet appareil"}
            </p>
          </div>
        </div>
        <div className="mt-4 grid gap-2">
          <Link
            href="/commandes"
            className="flex items-center justify-between rounded-xl border border-line bg-white px-3.5 py-3 text-sm font-semibold transition hover:border-orange/30 hover:text-orange"
          >
            <span className="flex items-center gap-2">
              <ClipboardList className="size-4 text-orange" /> Mes commandes
            </span>
            <span className="flex items-center gap-1.5 text-xs text-muted">
              {orderCount} <ArrowRight className="size-3.5" />
            </span>
          </Link>
          <Link
            href="/menu"
            className="flex items-center justify-between rounded-xl border border-line bg-white px-3.5 py-3 text-sm font-semibold transition hover:border-orange/30 hover:text-orange"
          >
            <span className="flex items-center gap-2">
              <MapPin className="size-4 text-orange" /> Découvrir la carte
            </span>
            <ArrowRight className="size-3.5 text-muted" />
          </Link>
        </div>
        <p className="mt-4 text-[10.5px] leading-relaxed text-muted">
          Vos coordonnées et votre historique restent dans le stockage local de votre
          navigateur. Aucun compte client n&apos;est nécessaire.
        </p>
      </aside>

      <form onSubmit={submit} className="rounded-[1.5rem] border border-line bg-white/70 p-5">
        <h2 className="font-display text-lg font-extrabold tracking-tight">
          Informations de livraison
        </h2>
        <p className="mt-0.5 text-xs text-muted">
          Pré-remplies lors de votre prochaine commande.
        </p>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <ProfileField
            label="Nom"
            value={profile.name}
            onChange={(value) => update("name", value)}
            placeholder="Votre nom"
          />
          <ProfileField
            label="Téléphone"
            value={profile.phone}
            onChange={(value) => update("phone", value)}
            placeholder="+226 70 00 00 00"
            type="tel"
          />
          <ProfileField
            label="Quartier"
            value={profile.neighborhood}
            onChange={(value) => update("neighborhood", value)}
            placeholder="Votre quartier"
          />
          <ProfileField
            label="Adresse"
            value={profile.address}
            onChange={(value) => update("address", value)}
            placeholder="Rue, secteur, repère…"
          />
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <button
            type="submit"
            className="inline-flex h-11 items-center gap-2 rounded-full bg-ink px-5 text-sm font-bold text-cream transition hover:bg-orange"
          >
            {saved ? <Check className="size-4" /> : <Phone className="size-4" />}
            {saved ? "Enregistré" : "Enregistrer"}
          </button>
          <button
            type="button"
            onClick={clearAll}
            className="inline-flex h-11 items-center gap-2 rounded-full border border-line px-4 text-xs font-bold text-muted transition hover:border-red-200 hover:bg-red-50 hover:text-red-600"
          >
            <Trash2 className="size-3.5" /> Effacer mes données
          </button>
        </div>
      </form>
    </div>
  );
}

function ProfileField({
  label,
  value,
  onChange,
  placeholder,
  type = "text",
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  type?: string;
}) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-xs font-bold">{label}</span>
      <input
        type={type}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        className="h-11 w-full rounded-xl border border-line bg-white px-3 text-sm outline-none transition focus:border-orange/50 focus:ring-4 focus:ring-orange/10"
      />
    </label>
  );
}
