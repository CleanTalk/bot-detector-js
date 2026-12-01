<script lang="ts">
  import { onMount } from "svelte";
  import { loadBotDetector, onEventToken } from "cleantalk-bot-detector";
  let token: string | null = null;
  onMount(() => {
    loadBotDetector();
    return onEventToken((t) => (token = t));
  });
</script>

<form action="/api/contact" method="post">
  <input type="hidden" name="ct_bot_detector_event_token" value={token ?? ""} />
  <input name="email" type="email" required />
  <textarea name="message" required />
  <button type="submit">Send</button>
</form>
