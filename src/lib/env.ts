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

export const siteUrl =
  (process.env.NEXT_PUBLIC_SITE_URL?.trim() || undefined)?.replace(/\/$/, "") ||
  (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : "http://localhost:3000");

export const siteName = "Speed Repas";
