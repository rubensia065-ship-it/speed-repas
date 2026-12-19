"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { MapPin, ShoppingBag } from "lucide-react";
import { Logo } from "@/components/logo";
import { SearchBar } from "@/components/header/search-bar";
import { NotificationBell } from "@/components/header/notification-bell";
import { useCart } from "@/components/cart/cart-provider";

const NAV = [
  { href: "/", label: "Accueil" },
  { href: "/menu", label: "Menu" },
  { href: "/offres", label: "Offres" },
];

export function SiteHeader({ city }: { city: string }) {
  const pathname = usePathname();
  const { count, openCart, mounted } = useCart();

  return (
    <header className="sticky top-0 z-50 border-b border-line/70 bg-cream/85 backdrop-blur-xl">
      <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex items-center gap-3 py-2.5 sm:gap-4 sm:py-3 lg:h-20 lg:py-0">
          <div className="min-w-0 flex-1 lg:flex-none">
            <p className="mb-1 hidden text-xs font-semibold tracking-wide text-muted sm:block">
              Bonjour, gourmand <span aria-hidden="true">👋</span>
            </p>
            <Logo />
          </div>

          <nav
            aria-label="Navigation principale"
            className="hidden items-center gap-1 lg:flex"
          >
            {NAV.map((item) => {
              const active =
                item.href === "/"
                  ? pathname === "/"
                  : pathname.startsWith(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`rounded-full px-4 py-2 text-sm font-semibold transition ${
                    active
                      ? "bg-ink text-cream"
                      : "text-ink-soft hover:bg-white/80 hover:text-orange"
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>

          <div className="hidden max-w-md flex-1 lg:block">
            <SearchBar compact />
          </div>

          <div className="hidden items-center gap-2 rounded-full border border-line bg-white/55 px-3 py-2 text-xs font-semibold text-muted xl:flex">
            <MapPin className="size-4 text-orange" strokeWidth={2.2} />
            <span className="max-w-[10rem] truncate">{city}</span>
          </div>

          <div className="flex items-center gap-2">
            <NotificationBell />
            <button
              type="button"
              onClick={openCart}
              aria-label={`Ouvrir le panier, ${count} article${count > 1 ? "s" : ""}`}
              className="group relative flex h-11 items-center gap-2 rounded-2xl bg-orange px-3 text-white shadow-[0_10px_24px_-12px_rgba(240,90,40,0.9)] transition duration-200 hover:-translate-y-0.5 hover:bg-orange-deep sm:px-4"
            >
              <ShoppingBag className="size-[19px]" strokeWidth={2.2} />
              <span className="sr-only">Ouvrir le panier, {mounted ? count : 0} article{mounted && count > 1 ? "s" : ""}</span>
              <span
                key={mounted ? count : "initial"}
                className={`grid min-w-5 place-items-center rounded-full bg-white/20 px-1 text-xs font-bold ${
                  mounted && count > 0 ? "animate-cart-pop" : ""
                }`}
              >
                {mounted ? count : 0}
              </span>
              <span className="hidden text-sm font-bold sm:inline">Panier</span>
            </button>
          </div>
        </div>

        <div className="pb-3 lg:hidden">
          <SearchBar />
        </div>
      </div>
    </header>
  );
}
