<script lang="ts" setup>
import { createLogger } from '@/core/logger.ts';
import appPlatform from '@platform';
import { onBeforeUnmount, onMounted, useTemplateRef } from 'vue';

// Apart from `expanded`, changing these won't update a running ad. Give the slot a new key to recreate it
const props = defineProps<{
  containerId: string;
  width: number;
  height: number;
  extraSizes?: { width: number; height: number }[];
  enableHighImpact?: boolean;
  expanded?: boolean;
}>();

const emit = defineEmits<{
  (e: 'highImpactChange', loaded: boolean): void;
}>();

// The Overwolf ads script loads in the background, so give it up to 10 seconds to show up
const nativeRetry = {
  attempts: 40,
  delayMs: 250,
};

const logger = createLogger(`AdSlot.vue[${props.containerId}]`);
const mountPoint = useTemplateRef<HTMLDivElement>("mountPoint");

let nativeAd: any = null;
let nativeWaitTimer: ReturnType<typeof setTimeout> | null = null;

onMounted(() => {
  if (!mountPoint.value) {
    return;
  }

  if (appPlatform.isElectron) {
    mountElectron(mountPoint.value);
  } else {
    mountNative(mountPoint.value);
  }
});

onBeforeUnmount(() => {
  if (nativeWaitTimer) {
    clearTimeout(nativeWaitTimer);
  }

  if (nativeAd) {
    try {
      nativeAd.shutdown();
    } catch (e) {
      logger.warn("Failed to shut down ad", e);
    }
    nativeAd = null;
  }
});

function mountElectron(elm: HTMLDivElement) {
  const view = document.createElement("owadview");
  view.setAttribute("cid", props.containerId);
  if (props.enableHighImpact) {
    view.setAttribute("adstyle", "high-impact-ad;");
  }

  attachListeners(view);
  elm.appendChild(view);
}

function mountNative(elm: HTMLDivElement, attempt = 0) {
  if (typeof OwAd === 'undefined' || !OwAd) {
    if (attempt >= nativeRetry.attempts) {
      logger.info("No advert object available");
      return;
    }

    nativeWaitTimer = setTimeout(() => mountNative(elm, attempt + 1), nativeRetry.delayMs);
    return;
  }

  const size = { width: props.width, height: props.height };
  nativeAd = new OwAd(elm, {
    size: props.extraSizes?.length ? [size, ...props.extraSizes] : size,
    containerId: props.containerId,
    enableHighImpact: props.enableHighImpact,
  });

  // Overwolf only, the other events work on Electron as well
  nativeAd.addEventListener('error', (error: any) => logger.info("Failed to load ad", error));
  attachListeners(nativeAd);
}

function attachListeners(target: { addEventListener(type: string, listener: () => void): void }) {
  target.addEventListener('player_loaded', () => logger.info("Video ad player loaded"));
  target.addEventListener('display_ad_loaded', () => logger.info("Display ad loaded and ready"));
  target.addEventListener('play', () => logger.info("Ad started playing"));
  target.addEventListener('impression', () => logger.info("Video ad impression counted"));
  target.addEventListener('complete', () => logger.info("Video ad finished playing"));

  if (!props.enableHighImpact) {
    return;
  }

  target.addEventListener('high-impact-ad-loaded', () => {
    logger.info("High impact ad loaded");
    emit('highImpactChange', true);
  });
  target.addEventListener('high-impact-ad-removed', () => {
    logger.info("High impact ad removed");
    emit('highImpactChange', false);
  });
}
</script>

<template>
  <div
    ref="mountPoint"
    class="ad-slot flex items-center justify-center"
    :style="expanded
      ? { width: '100%', height: '100%' }
      : { width: `${width}px`, height: `${height}px` }"
  />
</template>

<style scoped lang="scss">
.ad-slot {
  position: relative;
  flex-shrink: 0;
  background: transparent;
}
</style>
