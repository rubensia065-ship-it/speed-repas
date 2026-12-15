import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft, ShieldCheck } from "lucide-react";
import { Logo } from "@/components/logo";
import { LoginForm } from "@/app/admin/login/login-form";
import { getAdminSession } from "@/lib/auth";
import { isLocalMode } from "@/lib/env";

export const metadata: Metadata = {
  title: "Connexion administrateur",
  robots: { index: false, follow: false },
};

export default async function AdminLoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const session = await getAdminSession();
  if (session) redirect("/admin");
  const params = await searchParams;
  const next = params.next?.startsWith("/admin") ? params.next : "/admin";

  return (
    <div className="grid min-h-dvh bg-cream lg:grid-cols-[1.05fr_0.95fr]">
      <div className="relative hidden overflow-hidden bg-ink lg:block">
        <Image
          src="/images/food/hero-burger.jpg"
          alt=""
          fill
          priority
          sizes="55vw"
          className="object-cover opacity-80"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-ink via-ink/35 to-ink/10" />
        <div className="absolute inset-x-0 bottom-0 p-10">
          <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-amber">
            Espace équipe
          </p>
          <p className="mt-2 max-w-md font-display text-3xl font-extrabold leading-tight tracking-[-0.04em] text-cream">
            Gérez votre carte, vos commandes et vos offres au même endroit.
          </p>
          <p className="mt-3 flex items-center gap-2 text-xs text-cream/60">
            <ShieldCheck className="size-4 text-amber" />
            Accès sécurisé · Supabase Auth & RLS
          </p>
        </div>
      </div>

      <div className="flex flex-col justify-center px-5 py-10 sm:px-10 lg:px-16">
        <div className="mx-auto w-full max-w-sm">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-bold text-muted transition hover:text-orange"
          >
            <ArrowLeft className="size-3.5" /> Retour au site
          </Link>
          <div className="mt-8">
            <Logo />
          </div>
          <h1 className="mt-8 font-display text-[2rem] font-extrabold leading-none tracking-[-0.05em]">
            Connexion
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-muted">
            Connectez-vous pour gérer le menu et suivre les commandes en temps réel.
          </p>

          {isLocalMode ? (
            <div className="mt-4 rounded-xl border border-amber/30 bg-amber/10 px-3.5 py-2.5 text-[11px] leading-relaxed text-ink-soft">
              <strong>Mode local.</strong> Utilisez la valeur de{" "}
              <code className="rounded bg-white/70 px-1 py-0.5">ADMIN_PASSWORD</code> de votre
              fichier <code className="rounded bg-white/70 px-1 py-0.5">.env.local</code>.
            </div>
          ) : null}

          <LoginForm localMode={isLocalMode} next={next} />
        </div>
      </div>
    </div>
  );
}
