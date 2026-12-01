// app/contact/page.tsx (Next.js App Router)
"use client";
import { useBotDetector } from "cleantalk-bot-detector/react";
import { sendMessage } from "./actions";

export default function ContactPage() {
  const token = useBotDetector();
  return (
    <form action={sendMessage}>
      <input type="hidden" name="ct_bot_detector_event_token" value={token ?? ""} />
      <input name="email" type="email" required />
      <textarea name="message" required />
      <button type="submit">Send</button>
    </form>
  );
}

// app/contact/actions.ts
// "use server";
// import { headers } from "next/headers";
// import { CleanTalk, getClientIp, getEventToken } from "cleantalk-antispam";
// const ct = new CleanTalk({ apiKey: process.env.CLEANTALK_API_KEY! });
// export async function sendMessage(form: FormData) {
//   const verdict = await ct.checkMessage({
//     senderEmail: String(form.get("email")),
//     message: String(form.get("message")),
//     senderIp: getClientIp(await headers()),
//     eventToken: getEventToken(form),
//   });
//   if (verdict.isSpam) throw new Error("Message rejected as spam");
//   // save the message
// }
