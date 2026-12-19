"use client";

import type { AdminNotification } from "@/lib/types";

export type AdminAlertKind = "new_order" | "delivery_confirmed";

const SOUND_KEY = "speedrepas.admin.sound.v1";

let audioContext: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (!audioContext) {
    const Ctor =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!Ctor) return null;
    try {
      audioContext = new Ctor();
    } catch {
      return null;
    }
  }
  return audioContext;
}

export function getSoundEnabled(): boolean {
  if (typeof window === "undefined") return true;
  try {
    return window.localStorage.getItem(SOUND_KEY) !== "off";
  } catch {
    return true;
  }
}

export function setSoundEnabled(enabled: boolean) {
  try {
    window.localStorage.setItem(SOUND_KEY, enabled ? "on" : "off");
  } catch {
    // Stockage indisponible (navigation privée) : le réglage reste en mémoire.
  }
}

/** Débloque l'AudioContext lors d'un geste utilisateur (obligatoire sur iOS/Android). */
export async function unlockAdminAudio(): Promise<boolean> {
  const context = getAudioContext();
  if (!context) return false;
  if (context.state === "suspended") {
    try {
      await context.resume();
    } catch {
      return false;
    }
  }
  return context.state === "running";
}

export function isAudioUnlocked(): boolean {
  return audioContext?.state === "running";
}

function playTone(
  context: AudioContext,
  frequency: number,
  start: number,
  duration: number,
  gain: number,
  type: OscillatorType,
) {
  const oscillator = context.createOscillator();
  const volume = context.createGain();
  oscillator.type = type;
  oscillator.frequency.setValueAtTime(frequency, start);
  volume.gain.setValueAtTime(0.0001, start);
  volume.gain.exponentialRampToValueAtTime(gain, start + 0.025);
  volume.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  oscillator.connect(volume);
  volume.connect(context.destination);
  oscillator.start(start);
  oscillator.stop(start + duration + 0.04);
}

/**
 * Joue une alerte sonore synthétisée (aucun fichier audio à télécharger).
 * - Nouvelle commande : carillon vif et répété, audible depuis une autre pièce.
 * - Livraison confirmée : deux notes douces.
 */
export async function playAdminAlert(kind: AdminAlertKind): Promise<boolean> {
  const context = getAudioContext();
  if (!context) return false;
  try {
    if (context.state === "suspended") await context.resume();
  } catch {
    return false;
  }
  if (context.state !== "running") return false;

  const start = context.currentTime + 0.03;
  if (kind === "new_order") {
    const notes: [number, number][] = [
      [880, 0],
      [1174.66, 0.16],
      [1567.98, 0.32],
      [1567.98, 0.64],
      [1174.66, 0.8],
      [1567.98, 0.96],
    ];
    for (const [frequency, offset] of notes) {
      playTone(context, frequency, start + offset, 0.36, 0.18, "triangle");
      playTone(context, frequency / 2, start + offset, 0.32, 0.06, "sine");
    }
  } else {
    const notes: [number, number][] = [
      [987.77, 0],
      [1318.51, 0.16],
    ];
    for (const [frequency, offset] of notes) {
      playTone(context, frequency, start + offset, 0.34, 0.12, "sine");
    }
  }
  return true;
}

/** Retour haptique sur Android ; ignoré silencieusement sur iOS. */
export function vibrateAdminAlert(kind: AdminAlertKind) {
  if (typeof navigator === "undefined" || typeof navigator.vibrate !== "function") return;
  try {
    navigator.vibrate(kind === "new_order" ? [220, 90, 220, 90, 320] : [120]);
  } catch {
    // Vibration non autorisée.
  }
}

/** Notification système (utile quand l'onglet administrateur est en arrière-plan). */
export function showDesktopAlert(notification: AdminNotification) {
  if (typeof Notification === "undefined" || Notification.permission !== "granted") return;
  const isOrder = notification.type === "new_order";
  const title = isOrder
    ? "🔔 Nouvelle commande Speed Repas"
    : "✅ Livraison confirmée";
  const body = [
    `${notification.order_number} · ${notification.customer_name}`,
    notification.driver_name,
    notification.amount_fcfa != null
      ? `${notification.amount_fcfa.toLocaleString("fr-FR")} FCFA`
      : null,
  ]
    .filter(Boolean)
    .join(" · ");
  try {
    const systemNotification = new Notification(title, {
      body,
      icon: "/favicon.svg",
      tag: `speedrepas-${notification.order_number}-${notification.type}`,
    });
    systemNotification.onclick = () => {
      window.focus();
      systemNotification.close();
    };
  } catch {
    // Certains navigateurs mobiles exigent un Service Worker : on ignore.
  }
}

export async function requestDesktopAlertsPermission(): Promise<void> {
  if (typeof Notification === "undefined" || Notification.permission !== "default") return;
  try {
    await Notification.requestPermission();
  } catch {
    // Permission refusée ou API indisponible.
  }
}
