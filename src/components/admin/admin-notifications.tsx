"use client";

// La préférence de son est stockée dans le navigateur : elle est lue après le
// montage pour éviter toute divergence d'hydratation.
/* eslint-disable react-hooks/set-state-in-effect */

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Bell,
  BellRing,
  Bike,
  CheckCheck,
  CheckCircle2,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import { formatDateFr, formatFcfa } from "@/lib/format";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import type { AdminNotification } from "@/lib/types";
import {
  getSoundEnabled,
  playAdminAlert,
  requestDesktopAlertsPermission,
  setSoundEnabled as persistSoundEnabled,
  showDesktopAlert,
  unlockAdminAudio,
  vibrateAdminAlert,
  type AdminAlertKind,
} from "@/lib/admin-alert";
import {
  markAllNotificationsReadAction,
  markNotificationReadAction,
} from "@/app/admin/(protected)/actions";

function alertKind(notification: AdminNotification): AdminAlertKind {
  return notification.type === "new_order" ? "new_order" : "delivery_confirmed";
}

export function AdminNotifications({
  initialNotifications,
}: {
  initialNotifications: AdminNotification[];
}) {
  const router = useRouter();
  const [notifications, setNotifications] = useState(initialNotifications);
  const [open, setOpen] = useState(false);
  const [toast, setToast] = useState<AdminNotification | null>(null);
  const [soundEnabled, setSoundEnabledState] = useState(true);
  const [unlocked, setUnlocked] = useState(false);
  const newestRef = useRef(initialNotifications[0]?.id ?? null);
  const containerRef = useRef<HTMLDivElement>(null);
  const baseTitleRef = useRef<string>("");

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
        const isNew = Boolean(latest && latest.id !== newestRef.current);
        newestRef.current = latest?.id ?? newestRef.current;
        setNotifications(items);
        if (announce && isNew && latest) {
          const kind = alertKind(latest);
          if (getSoundEnabled()) void playAdminAlert(kind);
          vibrateAdminAlert(kind);
          showDesktopAlert(latest);
          if (
            document.hidden &&
            latest.type === "new_order" &&
            baseTitleRef.current
          ) {
            document.title = "🔔 Nouvelle commande — Speed Repas";
          }
          setToast(latest);
          router.refresh();
        }
      } catch {
        // Nouvelle tentative au prochain rafraîchissement.
      }
    },
    [router],
  );

  // Préférence de son + déblocage audio au premier geste (obligatoire iOS/Android).
  useEffect(() => {
    baseTitleRef.current = document.title;
    setSoundEnabledState(getSoundEnabled());

    function unlock() {
      void unlockAdminAudio().then((ok) => {
        if (ok) setUnlocked(true);
      });
    }
    function restoreTitle() {
      if (!document.hidden && baseTitleRef.current) {
        document.title = baseTitleRef.current;
      }
    }

    if (getSoundEnabled()) unlock();
    window.addEventListener("pointerdown", unlock, { passive: true });
    window.addEventListener("keydown", unlock);
    window.addEventListener("touchstart", unlock, { passive: true });
    document.addEventListener("visibilitychange", restoreTitle);
    return () => {
      window.removeEventListener("pointerdown", unlock);
      window.removeEventListener("keydown", unlock);
      window.removeEventListener("touchstart", unlock);
      document.removeEventListener("visibilitychange", restoreTitle);
    };
  }, []);

  // Supabase Realtime : notification instantanée à chaque commande ou livraison confirmée.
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

  async function toggleSound() {
    const next = !soundEnabled;
    setSoundEnabledState(next);
    persistSoundEnabled(next);
    if (next) {
      const ok = await unlockAdminAudio();
      setUnlocked(ok);
      if (ok) {
        void playAdminAlert("delivery_confirmed");
        vibrateAdminAlert("delivery_confirmed");
      }
      void requestDesktopAlertsPermission();
    }
  }

  async function enableSoundFromChip() {
    const ok = await unlockAdminAudio();
    setUnlocked(ok);
    if (ok) {
      persistSoundEnabled(true);
      setSoundEnabledState(true);
      void playAdminAlert("delivery_confirmed");
      void requestDesktopAlertsPermission();
    }
  }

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

  const toastIsOrder = toast?.type === "new_order";

  return (
    <div
      ref={containerRef}
      className="fixed bottom-4 right-4 z-50 flex items-end gap-2 sm:bottom-5 sm:right-5"
      style={{
        bottom: "max(1rem, env(safe-area-inset-bottom))",
        right: "max(1rem, env(safe-area-inset-right))",
      }}
    >
      {soundEnabled && !unlocked ? (
        <button
          type="button"
          onClick={() => void enableSoundFromChip()}
          className="mb-0.5 inline-flex h-10 items-center gap-1.5 rounded-full border border-line bg-white px-3 text-[11px] font-bold text-ink shadow-[0_14px_40px_-18px_rgba(30,20,10,0.55)] transition hover:text-orange active:scale-95"
        >
          <Volume2 className="size-3.5 text-orange" />
          Activer le son
        </button>
      ) : null}

      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-label="Notifications"
        aria-expanded={open}
        className="relative grid size-12 place-items-center rounded-full border border-line bg-white text-ink shadow-[0_14px_40px_-14px_rgba(30,20,10,0.5)] transition hover:text-orange active:scale-95"
      >
        {unread > 0 ? (
          <BellRing className="size-5 animate-pulse text-orange" />
        ) : (
          <Bell className="size-5" />
        )}
        {unread > 0 ? (
          <span className="absolute -right-0.5 -top-0.5 grid min-w-5 place-items-center rounded-full bg-orange px-1.5 py-0.5 text-[10px] font-extrabold text-white">
            {unread > 9 ? "9+" : unread}
          </span>
        ) : null}
        {!soundEnabled ? (
          <span className="absolute -bottom-0.5 -left-0.5 grid size-5 place-items-center rounded-full border border-line bg-white text-muted">
            <VolumeX className="size-3" />
          </span>
        ) : null}
      </button>

      {open ? (
        <div className="absolute bottom-14 right-0 z-50 w-[min(88vw,22rem)] overflow-hidden rounded-2xl border border-line bg-white shadow-[0_24px_70px_-30px_rgba(30,20,10,0.5)]">
          <div className="flex items-center justify-between gap-2 border-b border-line/70 bg-cream/60 px-3.5 py-2.5">
            <div className="min-w-0">
              <p className="font-display text-sm font-extrabold tracking-tight">
                Notifications
              </p>
              <p className="text-[10px] text-muted">
                {unread > 0
                  ? `${unread} non lue${unread > 1 ? "s" : ""}`
                  : "Tout est à jour"}
              </p>
            </div>
            <div className="flex shrink-0 items-center gap-1">
              <button
                type="button"
                onClick={() => void toggleSound()}
                aria-pressed={soundEnabled}
                aria-label={soundEnabled ? "Couper le son des alertes" : "Activer le son des alertes"}
                title={
                  soundEnabled
                    ? "Son des alertes activé — cliquez pour couper"
                    : "Son des alertes coupé — cliquez pour activer"
                }
                className={`inline-flex h-8 items-center gap-1 rounded-full border px-2.5 text-[10px] font-bold transition ${
                  soundEnabled
                    ? "border-orange/30 bg-orange/10 text-orange"
                    : "border-line bg-white text-muted hover:text-orange"
                }`}
              >
                {soundEnabled ? (
                  <Volume2 className="size-3.5" />
                ) : (
                  <VolumeX className="size-3.5" />
                )}
                Son {soundEnabled ? "on" : "off"}
              </button>
              {unread > 0 ? (
                <button
                  type="button"
                  onClick={() => void markAllRead()}
                  aria-label="Tout marquer comme lu"
                  className="inline-flex h-8 items-center gap-1 rounded-full border border-line bg-white px-2.5 text-[10px] font-bold text-muted transition hover:text-orange"
                >
                  <CheckCheck className="size-3" />
                  Tout lire
                </button>
              ) : null}
            </div>
          </div>

          <ul className="max-h-[60vh] divide-y divide-line/70 overflow-y-auto">
            {notifications.length ? (
              notifications.map((notification) => {
                const isOrder = notification.type === "new_order";
                return (
                  <li
                    key={notification.id}
                    className={`px-3.5 py-3 text-left ${
                      notification.is_read
                        ? "bg-white"
                        : isOrder
                          ? "bg-orange/[0.06]"
                          : "bg-emerald-50/40"
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => void markRead(notification)}
                      className="flex w-full items-start gap-2 text-left"
                    >
                      <span
                        className={`mt-0.5 grid size-7 shrink-0 place-items-center rounded-full ${
                          isOrder
                            ? "bg-orange/15 text-orange"
                            : "bg-emerald-100 text-emerald-700"
                        }`}
                      >
                        {isOrder ? (
                          <BellRing className="size-4" />
                        ) : (
                          <CheckCircle2 className="size-4" />
                        )}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="flex items-start justify-between gap-2">
                          <span className="text-[11.5px] font-extrabold leading-snug">
                            {notification.title}
                          </span>
                          {!notification.is_read ? (
                            <span
                              className={`mt-1 size-1.5 shrink-0 rounded-full ${
                                isOrder ? "bg-orange" : "bg-emerald-500"
                              }`}
                            />
                          ) : null}
                        </span>
                        <span className="mt-0.5 block text-[10.5px] text-muted">
                          {notification.order_number} · {notification.customer_name}
                        </span>
                        <span className="mt-0.5 block text-[10.5px] text-muted">
                          {notification.driver_name
                            ? `${notification.driver_name} · `
                            : ""}
                          {notification.amount_fcfa != null
                            ? formatFcfa(notification.amount_fcfa)
                            : ""}{" "}
                          · {formatDateFr(notification.delivered_at)}
                        </span>
                      </span>
                    </button>
                  </li>
                );
              })
            ) : (
              <li className="px-4 py-8 text-center">
                <Bell className="mx-auto size-6 text-muted/50" />
                <p className="mt-2 text-[11px] font-semibold">Aucune notification</p>
                <p className="mt-0.5 text-[10px] text-muted">
                  Les nouvelles commandes et confirmations de livraison apparaîtront ici.
                </p>
              </li>
            )}
          </ul>
        </div>
      ) : null}

      {toast ? (
        <div className="fixed inset-x-3 bottom-20 z-[60] mx-auto max-w-sm sm:inset-x-auto sm:bottom-24 sm:right-5 sm:w-[22rem]">
          <div
            className={`overflow-hidden rounded-2xl border bg-white shadow-[0_24px_70px_-24px_rgba(16,90,50,0.45)] ${
              toastIsOrder ? "border-orange-200" : "border-emerald-200"
            }`}
          >
            <div className={`h-1 ${toastIsOrder ? "bg-orange" : "bg-emerald-500"}`} />
            <div className="flex items-start gap-2.5 p-3.5">
              <span
                className={`mt-0.5 grid size-9 shrink-0 place-items-center rounded-full ${
                  toastIsOrder
                    ? "bg-orange/15 text-orange"
                    : "bg-emerald-100 text-emerald-700"
                }`}
              >
                {toastIsOrder ? (
                  <BellRing className="size-5 animate-pulse" />
                ) : (
                  <Bike className="size-5" />
                )}
              </span>
              <div className="min-w-0 flex-1">
                <p
                  className={`text-[12.5px] font-extrabold ${
                    toastIsOrder ? "text-orange-deep" : "text-emerald-900"
                  }`}
                >
                  {toast.title}
                </p>
                <p className="mt-0.5 text-[11px] font-semibold text-ink-soft">
                  {toast.order_number} · {toast.customer_name}
                </p>
                <p className="mt-0.5 text-[10.5px] leading-relaxed text-muted">
                  {toast.driver_name ? `${toast.driver_name} · ` : ""}
                  {toast.amount_fcfa != null ? formatFcfa(toast.amount_fcfa) : ""} ·{" "}
                  {formatDateFr(toast.delivered_at)}
                </p>
                <div className="mt-2 flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setToast(null);
                      router.push("/admin/commandes");
                      router.refresh();
                    }}
                    className={`rounded-full px-3 py-1.5 text-[10px] font-bold text-white transition ${
                      toastIsOrder
                        ? "bg-orange hover:bg-orange-deep"
                        : "bg-emerald-600 hover:bg-emerald-700"
                    }`}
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
                className="grid size-8 place-items-center rounded-full text-muted transition hover:bg-cream active:scale-95"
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
