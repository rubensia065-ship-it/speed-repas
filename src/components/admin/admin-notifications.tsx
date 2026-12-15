"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Bell,
  BellRing,
  Bike,
  CheckCheck,
  CheckCircle2,
  X,
} from "lucide-react";
import { formatDateFr, formatFcfa } from "@/lib/format";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import type { AdminNotification } from "@/lib/types";
import {
  markAllNotificationsReadAction,
  markNotificationReadAction,
} from "@/app/admin/(protected)/actions";

export function AdminNotifications({
  initialNotifications,
}: {
  initialNotifications: AdminNotification[];
}) {
  const router = useRouter();
  const [notifications, setNotifications] = useState(initialNotifications);
  const [open, setOpen] = useState(false);
  const [toast, setToast] = useState<AdminNotification | null>(null);
  const newestRef = useRef(initialNotifications[0]?.id ?? null);
  const containerRef = useRef<HTMLDivElement>(null);

  const unread = notifications.filter((item) => !item.is_read).length;

  const load = useCallback(
    async (announce: boolean) => {
      try {
        const response = await fetch("/api/admin/notifications", {
          cache: "no-store",
        });
        if (!response.ok) return;
        const data = (await response.json()) as {
          notifications: AdminNotification[];
        };
        const items = data.notifications ?? [];
        const latest = items[0];
        const isNew = latest && latest.id !== newestRef.current;
        newestRef.current = latest?.id ?? newestRef.current;
        setNotifications(items);
        if (announce && isNew) {
          setToast(latest);
          router.refresh();
        }
      } catch {
        // Nouvelle tentative au prochain rafraîchissement.
      }
    },
    [router],
  );

  // Supabase Realtime : notification instantanée à chaque confirmation de livraison.
  useEffect(() => {
    const supabase = getSupabaseBrowserClient();
    if (!supabase) {
      const interval = window.setInterval(() => void load(true), 6_000);
      return () => window.clearInterval(interval);
    }

    const channel = supabase
      .channel("admin-notifications-realtime")
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "admin_notifications",
        },
        () => void load(true),
      )
      .subscribe();

    // Filet de sécurité si le websocket est indisponible.
    const interval = window.setInterval(() => void load(true), 30_000);

    return () => {
      window.clearInterval(interval);
      void supabase.removeChannel(channel);
    };
  }, [load]);

  useEffect(() => {
    if (!open) return;
    function onClick(event: MouseEvent) {
      if (!containerRef.current?.contains(event.target as Node)) setOpen(false);
    }
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, [open]);

  async function markAllRead() {
    setNotifications((current) =>
      current.map((item) => ({ ...item, is_read: true })),
    );
    await markAllNotificationsReadAction();
    router.refresh();
  }

  async function markRead(notification: AdminNotification) {
    if (notification.is_read) return;
    setNotifications((current) =>
      current.map((item) =>
        item.id === notification.id ? { ...item, is_read: true } : item,
      ),
    );
    await markNotificationReadAction(notification.id);
  }

  return (
    <div ref={containerRef} className="fixed bottom-4 right-4 z-50 sm:bottom-5 sm:right-5">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-label="Notifications"
        aria-expanded={open}
        className="relative grid size-12 place-items-center rounded-full border border-line bg-white text-ink shadow-[0_14px_40px_-14px_rgba(30,20,10,0.5)] transition hover:text-orange"
      >
        {unread > 0 ? (
          <BellRing className="size-5 text-orange" />
        ) : (
          <Bell className="size-5" />
        )}
        {unread > 0 ? (
          <span className="absolute -right-0.5 -top-0.5 grid min-w-5 place-items-center rounded-full bg-orange px-1.5 py-0.5 text-[10px] font-extrabold text-white">
            {unread > 9 ? "9+" : unread}
          </span>
        ) : null}
      </button>

      {open ? (
        <div className="absolute bottom-14 right-0 z-50 w-[min(88vw,22rem)] overflow-hidden rounded-2xl border border-line bg-white shadow-[0_24px_70px_-30px_rgba(30,20,10,0.5)]">
          <div className="flex items-center justify-between gap-2 border-b border-line/70 bg-cream/60 px-3.5 py-2.5">
            <div>
              <p className="font-display text-sm font-extrabold tracking-tight">
                Notifications
              </p>
              <p className="text-[10px] text-muted">
                {unread > 0
                  ? `${unread} non lue${unread > 1 ? "s" : ""}`
                  : "Tout est à jour"}
              </p>
            </div>
            {unread > 0 ? (
              <button
                type="button"
                onClick={() => void markAllRead()}
                className="inline-flex items-center gap-1 rounded-full border border-line bg-white px-2.5 py-1 text-[10px] font-bold text-muted transition hover:text-orange"
              >
                <CheckCheck className="size-3" />
                Tout lire
              </button>
            ) : null}
          </div>

          <ul className="max-h-[60vh] divide-y divide-line/70 overflow-y-auto">
            {notifications.length ? (
              notifications.map((notification) => (
                <li
                  key={notification.id}
                  className={`px-3.5 py-3 text-left ${
                    notification.is_read ? "bg-white" : "bg-emerald-50/40"
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => void markRead(notification)}
                    className="flex w-full items-start gap-2 text-left"
                  >
                    <span className="mt-0.5 grid size-7 shrink-0 place-items-center rounded-full bg-emerald-100 text-emerald-700">
                      <CheckCircle2 className="size-4" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-start justify-between gap-2">
                        <span className="text-[11.5px] font-extrabold leading-snug">
                          {notification.title}
                        </span>
                        {!notification.is_read ? (
                          <span className="mt-1 size-1.5 shrink-0 rounded-full bg-orange" />
                        ) : null}
                      </span>
                      <span className="mt-0.5 block text-[10.5px] text-muted">
                        {notification.order_number} · {notification.customer_name}
                      </span>
                      <span className="mt-0.5 block text-[10.5px] text-muted">
                        {notification.driver_name
                          ? `${notification.driver_name} · `
                          : ""}
                        {formatFcfa(notification.amount_fcfa)} ·{" "}
                        {formatDateFr(notification.delivered_at)}
                      </span>
                    </span>
                  </button>
                </li>
              ))
            ) : (
              <li className="px-4 py-8 text-center">
                <Bell className="mx-auto size-6 text-muted/50" />
                <p className="mt-2 text-[11px] font-semibold">Aucune notification</p>
                <p className="mt-0.5 text-[10px] text-muted">
                  Les confirmations de livraison apparaîtront ici.
                </p>
              </li>
            )}
          </ul>
        </div>
      ) : null}

      {toast ? (
        <div className="fixed inset-x-3 bottom-20 z-[60] mx-auto max-w-sm sm:inset-x-auto sm:right-5 sm:bottom-24 sm:w-[22rem]">
          <div className="overflow-hidden rounded-2xl border border-emerald-200 bg-white shadow-[0_24px_70px_-24px_rgba(16,90,50,0.45)]">
            <div className="h-1 bg-emerald-500" />
            <div className="flex items-start gap-2.5 p-3.5">
              <span className="mt-0.5 grid size-9 shrink-0 place-items-center rounded-full bg-emerald-100 text-emerald-700">
                <Bike className="size-5" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-[12.5px] font-extrabold text-emerald-900">
                  {toast.title}
                </p>
                <p className="mt-0.5 text-[11px] font-semibold text-ink-soft">
                  {toast.order_number} · {toast.customer_name}
                </p>
                <p className="mt-0.5 text-[10.5px] leading-relaxed text-muted">
                  {toast.driver_name ? `${toast.driver_name} · ` : ""}
                  {formatFcfa(toast.amount_fcfa)} · {formatDateFr(toast.delivered_at)}
                </p>
                <div className="mt-2 flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setToast(null);
                      router.push("/admin/commandes");
                    }}
                    className="rounded-full bg-emerald-600 px-3 py-1 text-[10px] font-bold text-white transition hover:bg-emerald-700"
                  >
                    Voir la commande
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setToast(null);
                      setOpen(true);
                    }}
                    className="text-[10px] font-bold text-muted"
                  >
                    Historique
                  </button>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setToast(null)}
                aria-label="Fermer la notification"
                className="grid size-6 place-items-center rounded-full text-muted transition hover:bg-cream"
              >
                <X className="size-3.5" />
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
