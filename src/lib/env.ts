export const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() ?? "";
export const supabaseAnonKey =
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim() ||
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim() ||
  "";

export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey);

export const allowLocalMode =
  process.env.NODE_ENV !== "production" ||
  process.env.ALLOW_LOCAL_MODE === "true";

export const isLocalMode = !isSupabaseConfigured && allowLocalMode;

function normalizeSiteUrl(value: string | undefined): string | undefined {
  const raw = value?.trim();
  if (!raw) return undefined;
  try {
    const candidate = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
    return new URL(candidate).origin;
  } catch {
    return undefined;
  }
}

// En priorité l'URL publique configurée, sinon le domaine de production Vercel
// (stable), puis l'URL du déploiement courant, puis le serveur local.
export const siteUrl =
  normalizeSiteUrl(process.env.NEXT_PUBLIC_SITE_URL) ||
  normalizeSiteUrl(process.env.VERCEL_PROJECT_PRODUCTION_URL) ||
  normalizeSiteUrl(process.env.VERCEL_URL) ||
  "http://localhost:3000";

export const siteName = "Speed Repas";
