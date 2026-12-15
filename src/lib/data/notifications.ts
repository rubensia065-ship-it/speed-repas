import "server-only";

import { isLocalMode } from "@/lib/env";
import { mutateDb, readDb } from "@/lib/local/db";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { AdminNotification } from "@/lib/types";

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function sortNotifications(items: AdminNotification[]) {
  return [...items].sort(
    (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime(),
  );
}

/** Historique des notifications administrateur (livraisons confirmées). */
export async function getAdminNotifications(limit = 30): Promise<AdminNotification[]> {
  if (isLocalMode) {
    const db = await readDb();
    return sortNotifications(db.notifications ?? []).slice(0, limit);
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) return [];
  const { data, error } = await supabase
    .from("admin_notifications")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(limit);
  if (error) throw error;
  return (data ?? []) as AdminNotification[];
}

export async function markNotificationRead(id: string): Promise<void> {
  if (!UUID_PATTERN.test(id)) return;

  if (isLocalMode) {
    await mutateDb(async (db) => {
      const notification = (db.notifications ?? []).find((item) => item.id === id);
      if (notification) notification.is_read = true;
    });
    return;
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) throw new Error("Supabase n'est pas configuré.");
  const { error } = await supabase
    .from("admin_notifications")
    .update({ is_read: true })
    .eq("id", id);
  if (error) throw error;
}

export async function markAllNotificationsRead(): Promise<void> {
  if (isLocalMode) {
    await mutateDb(async (db) => {
      for (const notification of db.notifications ?? []) {
        notification.is_read = true;
      }
    });
    return;
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) throw new Error("Supabase n'est pas configuré.");
  const { error } = await supabase
    .from("admin_notifications")
    .update({ is_read: true })
    .eq("is_read", false);
  if (error) throw error;
}
