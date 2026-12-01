# cleantalk-bot-detector

[![npm](https://img.shields.io/npm/v/cleantalk-bot-detector)](https://www.npmjs.com/package/cleantalk-bot-detector)
[![CI](https://github.com/CleanTalk/bot-detector-js/actions/workflows/ci.yml/badge.svg)](https://github.com/CleanTalk/bot-detector-js/actions/workflows/ci.yml)
[![license](https://img.shields.io/npm/l/cleantalk-bot-detector)](./LICENSE)

Front-end helpers for the [CleanTalk Bot Detector](https://cleantalk.org/bot-detection-api?utm_source=npm&utm_medium=package&utm_campaign=bot-detector-js): a small script that watches visitor behaviour (mouse, keyboard, scrolling, headless-browser signs, timing) and issues an **event token**. Send the token with your server-side spam check and CleanTalk tells bots from humans without showing a CAPTCHA.

Works with React, Next.js, Vue, Svelte and plain JavaScript. Zero dependencies, ESM + CJS, TypeScript types, safe to import on the server (no DOM access until called in the browser).

Server side: [`cleantalk-antispam`](https://www.npmjs.com/package/cleantalk-antispam) (Node.js) or any [CleanTalk API SDK](https://cleantalk.org/help/api-check-message). A free 7-day trial key: [cleantalk.org/register](https://cleantalk.org/register?product=anti-spam&utm_source=npm&utm_medium=package&utm_campaign=bot-detector-js).

## Install

```bash
npm install cleantalk-bot-detector
```

## Plain HTML form

For classic forms you do not even need this package: include the script and it adds a hidden field `ct_bot_detector_event_token` to every form on the page.

```html
<script src="https://fd.cleantalk.org/ct-bot-detector-wrapper.js" defer></script>
```

Use this package when you render forms from JavaScript, submit via fetch, or want a typed API.

## Plain JavaScript / fetch

```js
import { loadBotDetector, waitForEventToken } from "cleantalk-bot-detector";

loadBotDetector(); // once, e.g. on page load

form.addEventListener("submit", async (e) => {
  e.preventDefault();
  const token = await waitForEventToken(); // null if not issued yet
  await fetch("/api/contact", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, message, ct_bot_detector_event_token: token }),
  });
});
```

## React / Next.js

```tsx
"use client";
import { useBotDetector } from "cleantalk-bot-detector/react";

export function ContactForm() {
  const token = useBotDetector(); // loads the script once, updates when a new token arrives
  return (
    <form action="/api/contact" method="post">
      <input type="hidden" name="ct_bot_detector_event_token" value={token ?? ""} />
      <input name="email" type="email" required />
      <textarea name="message" required />
      <button type="submit">Send</button>
    </form>
  );
}
```

Server side (Next.js Route Handler with `cleantalk-antispam`):

```ts
import { CleanTalk } from "cleantalk-antispam";

const ct = new CleanTalk({ apiKey: process.env.CLEANTALK_API_KEY! });

export async function POST(req: Request) {
  const form = await req.formData();
  const verdict = await ct.checkMessage({
    senderEmail: String(form.get("email")),
    message: String(form.get("message")),
    senderIp: req.headers.get("x-forwarded-for")?.split(",")[0] ?? "",
    eventToken: String(form.get("ct_bot_detector_event_token") ?? ""),
  });
  if (verdict.isSpam) return new Response("Spam", { status: 403 });
  // ... save the message
  return Response.json({ ok: true });
}
```

More: [examples/](./examples) (Vue 3, Svelte, Next.js Server Action).

## API

| Function | What it does |
|---|---|
| `loadBotDetector(options?)` | Adds the script tag once. `options.src` to self-host, `options.nonce` for CSP. Resolves when the script has loaded. No-op on the server. |
| `getEventToken(form?)` | Current token or `null`. Reads the hidden field of `form` first, then `localStorage`. Tokens older than 10 minutes are ignored. |
| `onEventToken(cb)` | Calls `cb(token)` now (if a token exists) and on every new token. Returns an unsubscribe function. |
| `waitForEventToken(timeoutMs = 3000)` | Promise with the token, or `null` after the timeout. Call it right before a JS submit. |
| `withEventToken(payload)` | Returns a copy of `payload` with `ct_bot_detector_event_token` added when a token exists. |
| `useBotDetector(options?)` | React hook (`cleantalk-bot-detector/react`): loads the script and returns the current token. |
| `EVENT_TOKEN_FIELD` | `"ct_bot_detector_event_token"`, the field name the CleanTalk API expects. |

## How the token is used

1. The script collects behaviour signals and gets an event token from the CleanTalk cloud (`fd-api.cleantalk.org`). It refreshes the token while the visitor stays on the page.
2. Your form posts the token to your backend.
3. Your backend calls `check_message` / `check_newuser` / `check_bot` with `event_token`. CleanTalk joins the behaviour data to the request and returns `allow: 1` or `0`.

Without the token CleanTalk still checks email, IP, content and timing; the token adds behaviour analysis and catches headless browsers and automated clients. The script fails open: if it is blocked or slow, the form still works and the check falls back to the other signals.

## Privacy

The script sends browser and behaviour data to CleanTalk for the single purpose of bot detection. See [CleanTalk privacy policy](https://cleantalk.org/privacy-policy) and [Bot Detector help](https://cleantalk.org/help/bot-detector).

## Links

- [Tutorial: Next.js contact form without spam](https://blog.cleantalk.org/nextjs-contact-form-spam/)
- [Bot Detector](https://cleantalk.org/help/bot-detector)
- [Anti-Spam API docs](https://cleantalk.org/help/api-check-message)
- [cleantalk-antispam for Node.js](https://www.npmjs.com/package/cleantalk-antispam)
- [Pricing](https://cleantalk.org/price?utm_source=npm&utm_medium=package&utm_campaign=bot-detector-js), from $12 per year per site

MIT, CleanTalk Inc.
