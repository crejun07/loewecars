// Notification helpers: in-app sound (WebAudio chime) + native/desktop
// notifications (Notification API) + per-device preferences.
//
// Browsers block audio until a user gesture, so we lazily create ONE
// AudioContext and resume it on the first pointer/keyboard event so later
// chimes actually play.

let audioCtx: AudioContext | null = null;
let unlocked = false;
let chimeAudio: HTMLAudioElement | null = null;

function getChimeUrl(): string {
  const base =
    (typeof import.meta !== "undefined" && (import.meta as any).env?.BASE_URL) || "/";
  return `${base}teams-chime.mp3`;
}

function getChimeAudio(): HTMLAudioElement | null {
  if (typeof Audio === "undefined") return null;
  if (!chimeAudio) {
    chimeAudio = new Audio(getChimeUrl());
    chimeAudio.preload = "auto";
  }
  return chimeAudio;
}

// ---------------------------------------------------------------------------
// Preferences (per device, persisted in localStorage)
// ---------------------------------------------------------------------------
export type NotifPrefs = {
  sound: boolean;
  desktop: boolean;
  /** 0.0 to 1.0 */
  volume: number;
  /** Corner toast duration in seconds */
  durationSec: number;
};

const PREFS_KEY = "loewe:notif-prefs";
const PREFS_EVENT = "loewe:notif-prefs";
const defaultPrefs: NotifPrefs = { sound: true, desktop: true, volume: 0.75, durationSec: 8 };

export function getNotifPrefs(): NotifPrefs {
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    if (!raw) return { ...defaultPrefs };
    return { ...defaultPrefs, ...(JSON.parse(raw) as Partial<NotifPrefs>) };
  } catch {
    return { ...defaultPrefs };
  }
}

export function setNotifPrefs(patch: Partial<NotifPrefs>): NotifPrefs {
  const next = { ...getNotifPrefs(), ...patch };
  try {
    localStorage.setItem(PREFS_KEY, JSON.stringify(next));
    window.dispatchEvent(new CustomEvent<NotifPrefs>(PREFS_EVENT, { detail: next }));
  } catch {
    /* ignore */
  }
  return next;
}

/** Subscribe to preference changes (same tab). Returns an unsubscribe fn. */
export function onNotifPrefsChange(cb: (prefs: NotifPrefs) => void): () => void {
  const handler = (e: Event) => cb((e as CustomEvent<NotifPrefs>).detail ?? getNotifPrefs());
  window.addEventListener(PREFS_EVENT, handler);
  return () => window.removeEventListener(PREFS_EVENT, handler);
}

// ---------------------------------------------------------------------------
// Sound (WebAudio chime)
// ---------------------------------------------------------------------------
function getCtx(): AudioContext | null {
  try {
    const Ctx: any = (window as any).AudioContext || (window as any).webkitAudioContext;
    if (!Ctx) return null;
    if (!audioCtx) audioCtx = new Ctx();
    return audioCtx;
  } catch {
    return null;
  }
}

function unlock() {
  const ctx = getCtx();
  if (ctx) {
    if (ctx.state === "suspended") ctx.resume().catch(() => {});
    // Play a silent buffer to fully unlock on iOS/Safari.
    try {
      const buf = ctx.createBuffer(1, 1, 22050);
      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.connect(ctx.destination);
      src.start(0);
    } catch {
      /* ignore */
    }
  }
  const audio = getChimeAudio();
  if (audio && !unlocked) {
    try {
      const prevVol = audio.volume;
      audio.volume = 0;
      const p = audio.play();
      if (p && typeof p.then === "function") {
        p.then(() => {
          audio.pause();
          audio.currentTime = 0;
          audio.volume = prevVol;
        }).catch(() => {
          audio.volume = prevVol;
        });
      }
    } catch {
      /* ignore */
    }
  }
  unlocked = true;
}

export function initNotificationSound() {
  if (typeof window === "undefined") return;
  const handler = () => {
    unlock();
    window.removeEventListener("pointerdown", handler);
    window.removeEventListener("keydown", handler);
    window.removeEventListener("touchstart", handler);
  };
  window.addEventListener("pointerdown", handler, { once: false });
  window.addEventListener("keydown", handler, { once: false });
  window.addEventListener("touchstart", handler, { once: false });
}

function playTone(
  ctx: AudioContext,
  freq: number,
  startTime: number,
  duration: number,
  peakGain: number,
) {
  // Fundamental (warm sine) + soft octave overtone for a Teams-like marimba/bell chime
  const osc1 = ctx.createOscillator();
  const osc2 = ctx.createOscillator();
  const gain = ctx.createGain();

  osc1.type = "sine";
  osc1.frequency.setValueAtTime(freq, startTime);

  osc2.type = "triangle";
  osc2.frequency.setValueAtTime(freq * 2, startTime);

  const overtoneGain = ctx.createGain();
  overtoneGain.gain.setValueAtTime(0.18, startTime);

  gain.gain.setValueAtTime(0.0001, startTime);
  gain.gain.exponentialRampToValueAtTime(peakGain, startTime + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

  osc1.connect(gain);
  osc2.connect(overtoneGain);
  overtoneGain.connect(gain);
  gain.connect(ctx.destination);

  osc1.start(startTime);
  osc2.start(startTime);
  osc1.stop(startTime + duration + 0.02);
  osc2.stop(startTime + duration + 0.02);
}

function playFallbackChime(vol: number) {
  const ctx = getCtx();
  if (!ctx) return;
  if (ctx.state === "suspended") ctx.resume().catch(() => {});
  if (!unlocked && ctx.state !== "running") return;
  const now = ctx.currentTime + 0.01;
  playTone(ctx, 659.25, now, 0.14, 0.22 * vol);
  playTone(ctx, 987.77, now + 0.085, 0.36, 0.26 * vol);
}

export function playChime() {
  try {
    const prefs = getNotifPrefs();
    if (!prefs.sound || prefs.volume <= 0) return;
    const vol = Math.max(0, Math.min(1, prefs.volume));

    const audio = getChimeAudio();
    if (audio) {
      audio.volume = vol;
      audio.currentTime = 0;
      const p = audio.play();
      if (p && typeof p.catch === "function") {
        p.catch(() => playFallbackChime(vol));
      }
      return;
    }

    playFallbackChime(vol);
  } catch {
    /* ignore */
  }
}

// ---------------------------------------------------------------------------
// App / Dock / Favicon red unread badge (macOS Dock + browser tab)
// ---------------------------------------------------------------------------
const BASE_TITLE = "Loewe Cars · Gestión de Concesionario";
let baseIconImg: HTMLImageElement | null = null;

function updateFaviconBadge(count: number) {
  if (typeof document === "undefined") return;
  const base =
    (typeof import.meta !== "undefined" && (import.meta as any).env?.BASE_URL) || "/";
  const defaultHref = `${base}favicon-32.png`;

  let link = document.querySelector<HTMLLinkElement>('link[rel="icon"][sizes="32x32"]')
    || document.querySelector<HTMLLinkElement>('link[rel="icon"]');
  if (!link) {
    link = document.createElement("link");
    link.rel = "icon";
    document.head.appendChild(link);
  }

  if (count <= 0) {
    link.href = defaultHref;
    return;
  }

  const draw = (img: HTMLImageElement) => {
    try {
      const size = 64;
      const canvas = document.createElement("canvas");
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      ctx.drawImage(img, 0, 0, size, size);

      // Apple-style red badge in top-right corner
      const label = count > 99 ? "99+" : String(count);
      const radius = label.length > 2 ? 20 : 17;
      const cx = size - radius;
      const cy = radius;

      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      ctx.fillStyle = "#FF3B30";
      ctx.fill();

      ctx.fillStyle = "#FFFFFF";
      ctx.font = `bold ${label.length > 2 ? 17 : 22}px -apple-system, BlinkMacSystemFont, sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(label, cx, cy + 1);

      link!.href = canvas.toDataURL("image/png");
    } catch {
      /* ignore */
    }
  };

  if (baseIconImg && baseIconImg.complete && baseIconImg.naturalWidth > 0) {
    draw(baseIconImg);
    return;
  }

  const img = new Image();
  img.crossOrigin = "anonymous";
  img.onload = () => {
    baseIconImg = img;
    draw(img);
  };
  img.src = `${base}icon-192.png`;
}

export function setAppUnreadBadge(count: number) {
  try {
    const n = Math.max(0, Math.floor(count));
    if (typeof document !== "undefined") {
      document.title = n > 0 ? `(${n}) ${BASE_TITLE}` : BASE_TITLE;
    }
    updateFaviconBadge(n);

    if (typeof navigator !== "undefined") {
      const nav = navigator as any;
      if (n > 0 && typeof nav.setAppBadge === "function") {
        nav.setAppBadge(n).catch(() => {});
      } else if (n === 0 && typeof nav.clearAppBadge === "function") {
        nav.clearAppBadge().catch(() => {});
      }
    }
  } catch {
    /* ignore */
  }
}

// ---------------------------------------------------------------------------
// Native / desktop notifications (Notification API)
// ---------------------------------------------------------------------------
export type NotifPermission = NotificationPermission | "unsupported";

export function notificationsSupported(): boolean {
  return typeof window !== "undefined" && "Notification" in window;
}

export function notificationPermission(): NotifPermission {
  if (!notificationsSupported()) return "unsupported";
  return Notification.permission;
}

/**
 * Ask the browser for permission to show desktop notifications. Must be called
 * in response to a user gesture in most browsers. Safe to call repeatedly: if
 * the user already granted or denied, it resolves to the current state without
 * prompting again.
 */
export async function requestNotificationPermission(): Promise<NotifPermission> {
  if (!notificationsSupported()) return "unsupported";
  try {
    if (Notification.permission !== "default") return Notification.permission;
    return await Notification.requestPermission();
  } catch {
    return Notification.permission;
  }
}

/** Request permission once (per browser) on the first user gesture. */
export function autoRequestNotificationPermission() {
  if (typeof window === "undefined") return;
  if (!notificationsSupported()) return;
  if (Notification.permission !== "default") return;
  const handler = () => {
    window.removeEventListener("pointerdown", handler);
    window.removeEventListener("keydown", handler);
    if (getNotifPrefs().desktop) requestNotificationPermission();
  };
  window.addEventListener("pointerdown", handler, { once: true });
  window.addEventListener("keydown", handler, { once: true });
}

export interface SystemNotificationOptions {
  title: string;
  body?: string;
  tag?: string;
  /** Show even when the app window is focused. Default: false (only when hidden). */
  whenFocused?: boolean;
  onClick?: () => void;
  /** In-app path opened when the notification is clicked (service worker). */
  path?: string;
}

/**
 * Show a native OS notification. By default it only fires when the app is not
 * the focused/visible window, so it never duplicates an in-app toast the user
 * is already looking at. Respects the per-device "desktop" preference and the
 * browser permission. Falls back silently when unavailable.
 */
export function showSystemNotification(opts: SystemNotificationOptions): Notification | null {
  try {
    if (!notificationsSupported()) return null;
    if (!getNotifPrefs().desktop) return null;
    if (Notification.permission !== "granted") return null;
    const focused =
      typeof document !== "undefined" &&
      document.visibilityState === "visible" &&
      (typeof document.hasFocus !== "function" || document.hasFocus());
    if (focused && !opts.whenFocused) return null;

    const base =
      (typeof import.meta !== "undefined" && (import.meta as any).env?.BASE_URL) || "/";
    const options: NotificationOptions & { renotify?: boolean; requireInteraction?: boolean } = {
      body: opts.body,
      tag: opts.tag,
      icon: `${base}icon-192.png`,
      badge: `${base}icon-192.png`,
      silent: false,
      renotify: !!opts.tag,
      requireInteraction: true,
      data: { path: opts.path ?? null },
    };
    // Prefer the service worker: its notifications go to the OS notification
    // center and still show with the window minimized or in the background.
    if ("serviceWorker" in navigator && navigator.serviceWorker.controller) {
      navigator.serviceWorker.ready
        .then((reg) => reg.showNotification(opts.title, options))
        .catch(() => fallback());
      return null;
    }
    return fallback();

    function fallback(): Notification | null {
      try {
        const n = new Notification(opts.title, options);
        n.onclick = () => {
          try { window.focus(); } catch { /* ignore */ }
          opts.onClick?.();
          n.close();
        };
        return n;
      } catch {
        return null;
      }
    }
  } catch {
    return null;
  }
}
