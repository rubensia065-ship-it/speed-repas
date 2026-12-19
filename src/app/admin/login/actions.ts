"use server";

import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { clientIp, rateLimit } from "@/lib/rate-limit";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { isLocalMode } from "@/lib/env";
import {
  LOCAL_ADMIN_COOKIE,
  checkLocalAdminPassword,
  createLocalAdminToken,
  localAdminCookieOptions,
} from "@/lib/local-admin-token";

export type LoginState = { error?: string };

function safeNext(value: FormDataEntryValue | null) {
  const next = typeof value === "string" ? value : "";
  return next.startsWith("/admin") && !next.startsWith("//") ? next : "/admin";
}

export async function loginAction(
  _prev: LoginState,
  formData: FormData,
): Promise<LoginState> {
  const password = String(formData.get("password") ?? "");
  const next = safeNext(formData.get("next"));

  if (!password) return { error: "Saisissez votre mot de passe." };

  if (isLocalMode) {
    if (!checkLocalAdminPassword(password)) {
      return { error: "Mot de passe incorrect." };
    }
    const { token, maxAge } = createLocalAdminToken();
    const cookieStore = await cookies();
    cookieStore.set(LOCAL_ADMIN_COOKIE, token, localAdminCookieOptions(maxAge));
    redirect(next);
  }

  const email = String(formData.get("email") ?? "").trim();
  if (!email) return { error: "Saisissez votre adresse e-mail." };

  // Limitation des tentatives de connexion (par IP) contre la force brute.
  const requestHeaders = await headers();
  const ip = clientIp(new Request("http://localhost", { headers: requestHeaders }));
  const limited = rateLimit(`admin-login:${ip}`, 10, 5 * 60_000);
  if (!limited.ok) {
    return {
      error: `Trop de tentatives. Réessayez dans ${Math.ceil((limited.retryAfter ?? 300) / 60)} minute(s).`,
    };
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) return { error: "Supabase n'est pas configuré." };

  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error || !data.user) {
    return { error: "Identifiants incorrects." };
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", data.user.id)
    .maybeSingle();

  if (profile?.role !== "admin") {
    await supabase.auth.signOut();
    return { error: "Ce compte n'a pas les droits administrateur." };
  }

  redirect(next);
}

export async function logoutAction() {
  if (isLocalMode) {
    const cookieStore = await cookies();
    cookieStore.delete(LOCAL_ADMIN_COOKIE);
  } else {
    const supabase = await createSupabaseServerClient();
    await supabase?.auth.signOut();
  }
  redirect("/admin/login");
}
