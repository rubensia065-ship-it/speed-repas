import "server-only";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { isLocalMode } from "@/lib/env";
import {
  LOCAL_ADMIN_COOKIE,
  verifyLocalAdminToken,
} from "@/lib/local-admin-token";

export type AdminSession = {
  id: string;
  email: string;
  fullName: string | null;
  mode: "supabase" | "local";
};

export async function getAdminSession(): Promise<AdminSession | null> {
  if (isLocalMode) {
    const cookieStore = await cookies();
    const valid = verifyLocalAdminToken(cookieStore.get(LOCAL_ADMIN_COOKIE)?.value);
    if (!valid) return null;
    return {
      id: "local-admin",
      email: "admin@speedrepas.local",
      fullName: "Administrateur",
      mode: "local",
    };
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) return null;

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const { data: profile } = await supabase
    .from("profiles")
    .select("role, full_name")
    .eq("id", user.id)
    .maybeSingle();

  if (profile?.role !== "admin") return null;

  return {
    id: user.id,
    email: user.email ?? "",
    fullName: profile.full_name ?? null,
    mode: "supabase",
  };
}

export async function requireAdmin(): Promise<AdminSession> {
  const session = await getAdminSession();
  if (!session) redirect("/admin/login");
  return session;
}
