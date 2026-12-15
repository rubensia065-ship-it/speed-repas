"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Home, LayoutGrid, ReceiptText, Tag, User } from "lucide-react";

const ITEMS = [
  { href: "/", label: "Accueil", icon: Home, exact: true },
  { href: "/menu", label: "Menu", icon: LayoutGrid, exact: false },
  { href: "/offres", label: "Offres", icon: Tag, exact: false },
  { href: "/commandes", label: "Commandes", icon: ReceiptText, exact: false },
  { href: "/profil", label: "Profil", icon: User, exact: false },
];

export function BottomNav() {
  const pathname = usePathname();

  return (
    <nav
      aria-label="Navigation mobile"
      className="fixed inset-x-0 bottom-0 z-[70] border-t border-line/80 bg-[#fffdf9]/95 pb-[env(safe-area-inset-bottom)] shadow-[0_-12px_40px_-28px_rgba(64,42,22,0.35)] backdrop-blur-xl md:hidden"
    >
      <div className="mx-auto grid h-[4.35rem] max-w-md grid-cols-5 px-2">
        {ITEMS.map((item) => {
          const active = item.exact
            ? pathname === item.href
            : pathname === item.href || pathname.startsWith(`${item.href}/`);
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? "page" : undefined}
              className="group flex flex-col items-center justify-center gap-1 rounded-2xl"
            >
              <span
                className={`grid h-7 w-11 place-items-center rounded-full transition-all duration-300 ${
                  active ? "bg-orange/12 text-orange" : "text-muted group-hover:text-ink"
                }`}
              >
                <Icon className="size-[19px]" strokeWidth={active ? 2.4 : 2} />
              </span>
              <span
                className={`text-[10px] font-bold transition ${
                  active ? "text-orange" : "text-muted"
                }`}
              >
                {item.label}
              </span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
