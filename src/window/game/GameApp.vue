<script setup lang="ts">
import TitleBar from '@/components/layout/TitleBar.vue';
import AdAside from '@/components/layout/AdAside.vue';
</script>

<template>
  <div class="game-window dark dark:bg-dark-bg-gray dark:text-white">
    <TitleBar class="[grid-area:titlebar]" />

    <div class="[grid-area:content] min-w-0 min-h-0 overflow-y-auto">
      I'm a console!
    </div>

    <AdAside class="[grid-area:ads]" />
  </div>
</template>

<style scoped>
.game-window {
  display: grid;
  grid-template-areas:
    "titlebar titlebar"
    "content ads";
  grid-template-columns: 1fr auto;
  grid-template-rows: auto 1fr;
  height: 100%;
}
</style>
