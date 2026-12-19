import Link from "next/link";
import { ExternalLink, ShieldCheck } from "lucide-react";
import { AdminNav } from "@/components/admin/admin-nav";
import { AdminNotifications } from "@/components/admin/admin-notifications";
import { LogoutButton } from "@/components/admin/logout-button";
import { Logo } from "@/components/logo";
import { requireAdmin } from "@/lib/auth";
import { getAdminNotifications } from "@/lib/data/notifications";

export default async function ProtectedAdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await requireAdmin();
  const notifications = await getAdminNotifications(30);

  return (
    <div className="min-h-dvh">
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-64 flex-col bg-ink px-3 py-5 lg:flex">
        <div className="px-2">
          <Logo inverse compact href="/admin" />
        </div>
        <div className="mt-4 flex items-center gap-1.5 rounded-lg border border-cream/10 bg-white/5 px-2.5 py-1.5 text-[10px] font-semibold text-cream/55">
          <ShieldCheck className="size-3 text-amber" />
          {session.mode === "local" ? "Mode local (dev)" : "Supabase sécurisé"}
        </div>
        <AdminNav />
        <div className="mt-auto space-y-2 border-t border-cream/10 pt-3">
          <div className="px-3">
            <p className="truncate text-[11px] font-bold text-cream/80">
              {session.fullName || "Administrateur"}
            </p>
            <p className="truncate text-[10px] text-cream/40">{session.email}</p>
          </div>
          <Link
            href="/"
            target="_blank"
            className="flex items-center gap-2 rounded-xl px-3 py-2.5 text-[12px] font-semibold text-cream/50 transition hover:bg-white/10 hover:text-cream"
          >
            <ExternalLink className="size-4" />
            Voir le site
          </Link>
          <LogoutButton />
        </div>
      </aside>

      <div className="lg:pl-64">
        <header className="sticky top-0 z-30 border-b border-line/80 bg-[#f7f1e8]/90 backdrop-blur-xl lg:hidden">
          <div className="flex h-14 items-center justify-between gap-2 px-3 sm:px-4">
            <Logo compact href="/admin" />
            <div className="flex items-center gap-1">
              <Link
                href="/"
                target="_blank"
                className="grid size-11 place-items-center rounded-lg text-muted transition hover:bg-white hover:text-orange active:scale-95"
                aria-label="Voir le site"
              >
                <ExternalLink className="size-4" />
              </Link>
              <div className="rounded-lg bg-ink px-1">
                <LogoutButton compact />
              </div>
            </div>
          </div>
          <AdminNav mobile />
        </header>

        <main className="mx-auto w-full max-w-6xl px-4 pb-28 pt-5 sm:px-6 sm:py-7 lg:px-8 lg:pb-10">{children}</main>
      </div>

      <AdminNotifications initialNotifications={notifications} />
    </div>
  );
}
