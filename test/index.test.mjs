import { test } from "node:test";
import assert from "node:assert/strict";

// minimal DOM/localStorage stand-in for the browser-only module
const store = new Map();
globalThis.window = {
  localStorage: { getItem: (k) => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, v), removeItem: (k) => store.delete(k) },
  listeners: {},
  addEventListener(name, fn) { (this.listeners[name] ??= []).push(fn); },
  removeEventListener(name, fn) { this.listeners[name] = (this.listeners[name] ?? []).filter((f) => f !== fn); },
  dispatch(name, detail) { (this.listeners[name] ?? []).forEach((fn) => fn({ detail })); },
};
globalThis.document = { querySelector: () => null, createElement: () => ({ addEventListener() {}, setAttribute() {} }), head: { appendChild() {} } };

const m = await import("../dist/index.js");

test("getEventToken reads a fresh token from localStorage and ignores a stale one", () => {
  const now = Math.floor(Date.now() / 1000);
  store.set("bot_detector_event_token", JSON.stringify({ value: "tok123", timestamp: now }));
  assert.equal(m.getEventToken(), "tok123");
  store.set("bot_detector_event_token", JSON.stringify({ value: "old", timestamp: now - 700 }));
  assert.equal(m.getEventToken(), null);
  store.delete("bot_detector_event_token");
});

test("getEventToken prefers the hidden form field", () => {
  const form = { elements: { namedItem: (n) => (n === "ct_bot_detector_event_token" ? { value: "fieldtok" } : null) } };
  assert.equal(m.getEventToken(form), "fieldtok");
});

test("onEventToken receives new tokens and unsubscribes", () => {
  const seen = [];
  const off = m.onEventToken((t) => seen.push(t));
  globalThis.window.dispatch("botDetectorEventTokenUpdated", { eventToken: "evt1", timestamp: 1 });
  off();
  globalThis.window.dispatch("botDetectorEventTokenUpdated", { eventToken: "evt2", timestamp: 2 });
  assert.deepEqual(seen, ["evt1"]);
});

test("waitForEventToken resolves on event", async () => {
  const p = m.waitForEventToken(2000);
  globalThis.window.dispatch("botDetectorEventTokenUpdated", { eventToken: "evt3", timestamp: 3 });
  assert.equal(await p, "evt3");
});

test("withEventToken adds the field when a token exists", () => {
  const now = Math.floor(Date.now() / 1000);
  store.set("bot_detector_event_token", JSON.stringify({ value: "tok9", timestamp: now }));
  assert.deepEqual(m.withEventToken({ email: "a@b.c" }), { email: "a@b.c", ct_bot_detector_event_token: "tok9" });
  store.delete("bot_detector_event_token");
  assert.deepEqual(m.withEventToken({ email: "a@b.c" }), { email: "a@b.c" });
});
