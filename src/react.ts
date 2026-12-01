import { useEffect, useState } from "react";
import { loadBotDetector, onEventToken, getEventToken, type LoadOptions } from "./index";

export { loadBotDetector, getEventToken, onEventToken, waitForEventToken, withEventToken, EVENT_TOKEN_FIELD } from "./index";

/**
 * React hook: loads the CleanTalk Bot Detector once and returns the current
 * event token (null until the script issues one). Works in Next.js client
 * components ("use client").
 *
 * @example
 * const token = useBotDetector();
 * <form action={submit}>
 *   <input type="hidden" name="ct_bot_detector_event_token" value={token ?? ""} />
 */
export function useBotDetector(options?: LoadOptions): string | null {
  const [token, setToken] = useState<string | null>(() => getEventToken());
  useEffect(() => {
    let active = true;
    loadBotDetector(options).catch(() => {});
    const off = onEventToken((t) => {
      if (active) setToken(t);
    });
    return () => {
      active = false;
      off();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return token;
}
