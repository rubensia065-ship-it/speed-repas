"use client";

import { useActionState } from "react";
import { AlertCircle, Loader2, LockKeyhole, LogIn } from "lucide-react";
import { loginAction, type LoginState } from "@/app/admin/login/actions";

export function LoginForm({ localMode, next }: { localMode: boolean; next: string }) {
  const [state, formAction, pending] = useActionState<LoginState, FormData>(
    loginAction,
    {},
  );

  return (
    <form action={formAction} className="mt-6 space-y-3.5">
      <input type="hidden" name="next" value={next} />
      {!localMode ? (
        <label className="block">
          <span className="mb-1.5 block text-xs font-bold">Adresse e-mail</span>
          <input
            type="email"
            name="email"
            required
            autoComplete="email"
            placeholder="admin@speedrepas.bf"
            className="h-12 w-full rounded-xl border border-line bg-white px-3.5 text-sm outline-none transition focus:border-orange/50 focus:ring-4 focus:ring-orange/10"
          />
        </label>
      ) : null}
      <label className="block">
        <span className="mb-1.5 block text-xs font-bold">Mot de passe</span>
        <div className="relative">
          <LockKeyhole className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted" />
          <input
            type="password"
            name="password"
            required
            autoComplete="current-password"
            placeholder="••••••••••"
            className="h-12 w-full rounded-xl border border-line bg-white pl-10 pr-3.5 text-sm outline-none transition focus:border-orange/50 focus:ring-4 focus:ring-orange/10"
          />
        </div>
      </label>

      {state.error ? (
        <p
          role="alert"
          className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2.5 text-xs font-semibold text-red-700"
        >
          <AlertCircle className="mt-0.5 size-3.5 shrink-0" />
          {state.error}
        </p>
      ) : null}

      <button
        type="submit"
        disabled={pending}
        className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-orange text-sm font-bold text-white shadow-[0_14px_28px_-14px_rgba(240,90,40,0.9)] transition hover:bg-orange-deep disabled:cursor-wait disabled:opacity-70"
      >
        {pending ? <Loader2 className="size-4 animate-spin" /> : <LogIn className="size-4" />}
        {pending ? "Connexion…" : "Se connecter"}
      </button>

      <p className="text-[10.5px] leading-relaxed text-muted">
        Accès réservé à l&apos;équipe Speed Repas. Les tentatives de connexion sont
        protégées et les routes administrateur sont vérifiées côté serveur.
      </p>
    </form>
  );
}
