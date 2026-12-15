"use client";

import { useTransition } from "react";
import { Loader2, LogOut } from "lucide-react";
import { logoutAction } from "@/app/admin/login/actions";

export function LogoutButton({ compact = false }: { compact?: boolean }) {
  const [pending, startTransition] = useTransition();

  return (
    <button
      type="button"
      disabled={pending}
      onClick={() => startTransition(() => void logoutAction())}
      className={
        compact
          ? "grid size-9 place-items-center rounded-lg text-cream/60 transition hover:bg-white/10 hover:text-cream"
          : "flex w-full items-center gap-2 rounded-xl px-3 py-2.5 text-[12px] font-semibold text-cream/50 transition hover:bg-white/10 hover:text-cream"
      }
      aria-label="Se déconnecter"
    >
      {pending ? <Loader2 className="size-4 animate-spin" /> : <LogOut className="size-4" />}
      {!compact ? "Se déconnecter" : null}
    </button>
  );
}
