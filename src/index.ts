/**
 * CleanTalk Bot Detector: browser helpers for the behaviour-analysis script
 * https://fd.cleantalk.org/ct-bot-detector-wrapper.js
 *
 * The script watches visitor behaviour (mouse, keyboard, scrolling, headless
 * browser signs, timing), sends it to the CleanTalk cloud and issues an event
 * token. Pass that token with your server-side spam check (check_message,
 * check_newuser, check_bot) and the cloud links the behaviour data to the
 * request. Server SDK for Node.js: https://www.npmjs.com/package/cleantalk-antispam
 */

export const BOT_DETECTOR_SCRIPT_URL = "https://fd.cleantalk.org/ct-bot-detector-wrapper.js";
/** Name of the hidden field the script adds to every form on the page. */
export const EVENT_TOKEN_FIELD = "ct_bot_detector_event_token";
/** localStorage key the script keeps the current token in. */
export const EVENT_TOKEN_STORAGE_KEY = "bot_detector_event_token";
/** Window event the script fires when a new token is issued. */
export const EVENT_TOKEN_EVENT = "botDetectorEventTokenUpdated";
/** Tokens older than this are not used by the script itself (seconds). */
export const EVENT_TOKEN_LIFETIME_SECONDS = 600;

export interface LoadOptions {
  /** Override the script URL (for example a self-hosted copy). */
  src?: string;
  /** Add the defer attribute. Default true. */
  defer?: boolean;
  /** Add a nonce for Content Security Policy. */
  nonce?: string;
}

let loadPromise: Promise<void> | null = null;

function hasWindow(): boolean {
  return typeof window !== "undefined" && typeof document !== "undefined";
}

/**
 * Loads the Bot Detector script once. Safe to call many times and on the
 * server (resolves immediately without a DOM). Resolves when the script tag
 * has loaded; the first event token arrives a little later, see onEventToken.
 */
export function loadBotDetector(options: LoadOptions = {}): Promise<void> {
  if (!hasWindow()) return Promise.resolve();
  if (loadPromise) return loadPromise;
  const w = window as Window & { BOT_DETECTOR_LOADED?: boolean };
  if (w.BOT_DETECTOR_LOADED) {
    loadPromise = Promise.resolve();
    return loadPromise;
  }
  const src = options.src ?? BOT_DETECTOR_SCRIPT_URL;
  const existing = document.querySelector<HTMLScriptElement>(`script[src="${src}"]`);
  loadPromise = new Promise<void>((resolve, reject) => {
    const script = existing ?? document.createElement("script");
    if (!existing) {
      script.src = src;
      script.async = true;
      if (options.defer !== false) script.defer = true;
      if (options.nonce) script.setAttribute("nonce", options.nonce);
    }
    script.addEventListener("load", () => resolve(), { once: true });
    script.addEventListener(
      "error",
      () => {
        loadPromise = null;
        reject(new Error("cleantalk-bot-detector: failed to load " + src));
      },
      { once: true },
    );
    if (!existing) (document.head ?? document.body).appendChild(script);
  });
  return loadPromise;
}

/**
 * Returns the current event token, or null if the script has not issued one
 * yet (or it is older than 10 minutes). Reads the hidden form field first,
 * then localStorage. Safe on the server (returns null).
 */
export function getEventToken(form?: HTMLFormElement | null): string | null {
  if (!hasWindow()) return null;
  try {
    if (form) {
      const el = form.elements.namedItem(EVENT_TOKEN_FIELD) as HTMLInputElement | null;
      if (el && el.value) return el.value;
    }
    const raw = window.localStorage.getItem(EVENT_TOKEN_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { value?: unknown; timestamp?: unknown };
    const ts = Number(parsed.timestamp);
    const fresh = Number.isFinite(ts) ? ts + EVENT_TOKEN_LIFETIME_SECONDS > Math.floor(Date.now() / 1000) : true;
    return typeof parsed.value === "string" && parsed.value && fresh ? parsed.value : null;
  } catch {
    return null;
  }
}

export interface EventTokenDetail {
  eventToken: string;
  timestamp: number;
}

/**
 * Subscribes to new event tokens. The callback is also called right away if a
 * token already exists. Returns an unsubscribe function.
 */
export function onEventToken(callback: (token: string) => void): () => void {
  if (!hasWindow()) return () => {};
  const current = getEventToken();
  if (current) callback(current);
  const handler = (e: Event) => {
    const detail = (e as CustomEvent<EventTokenDetail>).detail;
    if (detail && typeof detail.eventToken === "string" && detail.eventToken) callback(detail.eventToken);
  };
  window.addEventListener(EVENT_TOKEN_EVENT, handler);
  return () => window.removeEventListener(EVENT_TOKEN_EVENT, handler);
}

/**
 * Resolves with the event token as soon as one is available, or with null
 * after timeoutMs (default 3000). Use it right before submitting a form from
 * JavaScript so the token is included even on a fast submit.
 */
export function waitForEventToken(timeoutMs = 3000): Promise<string | null> {
  if (!hasWindow()) return Promise.resolve(null);
  const current = getEventToken();
  if (current) return Promise.resolve(current);
  return new Promise((resolve) => {
    const timer = setTimeout(() => {
      off();
      resolve(getEventToken());
    }, timeoutMs);
    const off = onEventToken((token) => {
      clearTimeout(timer);
      off();
      resolve(token);
    });
  });
}

/**
 * Adds the event token to a payload you send to your backend from JavaScript
 * (fetch, axios): returns a copy with ct_bot_detector_event_token set when a
 * token exists. For normal HTML form posts you do not need this, the script
 * adds the hidden field itself.
 */
export function withEventToken<T extends Record<string, unknown>>(payload: T): T & { ct_bot_detector_event_token?: string } {
  const token = getEventToken();
  return token ? { ...payload, [EVENT_TOKEN_FIELD]: token } : { ...payload };
}
