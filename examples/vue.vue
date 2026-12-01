<script setup lang="ts">
import { onMounted, onUnmounted, ref } from "vue";
import { loadBotDetector, onEventToken } from "cleantalk-bot-detector";

const token = ref<string | null>(null);
let off = () => {};
onMounted(() => {
  loadBotDetector();
  off = onEventToken((t) => (token.value = t));
});
onUnmounted(() => off());
</script>

<template>
  <form action="/api/contact" method="post">
    <input type="hidden" name="ct_bot_detector_event_token" :value="token ?? ''" />
    <input name="email" type="email" required />
    <textarea name="message" required />
    <button type="submit">Send</button>
  </form>
</template>
