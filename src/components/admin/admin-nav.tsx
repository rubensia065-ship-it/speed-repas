"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Bike,
  FolderTree,
  LayoutDashboard,
  Megaphone,
  Package,
  ReceiptText,
  Settings,
} from "lucide-react";

const LINKS = [
  { href: "/admin", label: "Tableau de bord", icon: LayoutDashboard, exact: true },
  { href: "/admin/commandes", label: "Commandes", icon: ReceiptText },
  { href: "/admin/livreurs", label: "Gestion des livreurs", icon: Bike },
  { href: "/admin/produits", label: "Produits", icon: Package },
  { href: "/admin/categories", label: "Catégories", icon: FolderTree },
  { href: "/admin/promotions", label: "Bannières", icon: Megaphone },
  { href: "/admin/reglages", label: "Réglages", icon: Settings },
];

export function AdminNav({ mobile = false }: { mobile?: boolean }) {
  const pathname = usePathname();

  if (mobile) {
    return (
      <nav className="no-scrollbar flex gap-1 overflow-x-auto px-3 py-2" aria-label="Navigation admin">
        {LINKS.map((link) => {
          const active = link.exact
            ? pathname === link.href
            : pathname.startsWith(link.href);
          const Icon = link.icon;
          return (
            <Link
              key={link.href}
              href={link.href}
              className={`flex min-h-10 shrink-0 items-center gap-1.5 rounded-full px-3.5 py-2.5 text-xs font-bold transition active:scale-95 ${
                active ? "bg-ink text-cream" : "text-ink-soft hover:bg-white"
              }`}
            >
              <Icon className="size-3.5" />
              {link.label}
            </Link>
          );
        })}
      </nav>
    );
  }

  return (
    <nav className="mt-6 space-y-1" aria-label="Navigation administrateur">
      {LINKS.map((link) => {
        const active = link.exact
          ? pathname === link.href
          : pathname.startsWith(link.href);
        const Icon = link.icon;
        return (
          <Link
            key={link.href}
            href={link.href}
            className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-[13px] font-semibold transition ${
              active
                ? "bg-orange text-white shadow-[0_10px_22px_-14px_rgba(240,90,40,0.9)]"
                : "text-cream/65 hover:bg-white/8 hover:text-cream"
            }`}
          >
            <Icon className="size-4" />
            {link.label}
          </Link>
        );
      })}
    </nav>
  );
}
