<script lang="ts" setup>
import {createLogger} from '@/core/logger';
import {useTemplateRef, ref, computed, onBeforeUnmount, watch} from 'vue';
import { adContainerWidth, useAds } from '@/composables/useAds.ts';
import AdSlot from '@/components/layout/AdSlot.vue';
import { debounce } from '@/utils';

type Slot = {
  containerId: string;
  width: number;
  height: number;
  extraSizes?: { width: number; height: number }[];
};

type Layout = {
  name: string;
  slots: Slot[];
  gatedByRollout?: boolean;
};

const slotGap = 16;
const highImpactMinHeight = 670;
const resizeSettleMs = 500;

const adSlots = {
  tower: { containerId: "ftbapp_400x600_main", width: 400, height: 600, extraSizes: [{ width: 400, height: 300 }] },
  studio: { containerId: "ftbapp_400x300_main", width: 400, height: 300 },
  soloBanner: { containerId: "ftbapp_400x60_solo", width: 400, height: 60 },
  mpu: { containerId: "ftbapp_300x250_side", width: 300, height: 250 },
  dynamicBanner: { containerId: "ftbapp_400x60_dyn", width: 400, height: 60 },
  dynamicStudio: { containerId: "ftbapp_400x300_dyn", width: 400, height: 300 },
} satisfies Record<string, Slot>;

// Both lists are tallest first, we use the first one that fits
const orderedMainSlots: Slot[] = [adSlots.tower, adSlots.studio];

// Extra ads for the space above the tower
const orderedLayouts: Layout[] = [
  { name: "combo-classic-studio", slots: [adSlots.dynamicStudio, adSlots.mpu], gatedByRollout: true },
  { name: "combo-classic-banner", slots: [adSlots.dynamicBanner, adSlots.mpu], gatedByRollout: true },
  { name: "combo-classic", slots: [adSlots.mpu] },
  { name: "tower-plus", slots: [adSlots.soloBanner] },
];

const logger = createLogger("AdAside.vue");
const ads = useAds();

const asideRef = useTemplateRef<HTMLDivElement>("aside");
const height = ref(0); // 0 while the column isn't showing
const highImpactAdLoaded = ref(false);

const mainSlot = computed(() => orderedMainSlots.find((slot) => height.value >= slot.height));
const highImpactEligible = computed(() => height.value >= highImpactMinHeight);
const mainAdKey = computed(() => `${mainSlot.value?.containerId}-${highImpactEligible.value}`);

const topLayout = computed(() => {
  const space = height.value - adSlots.tower.height;
  return orderedLayouts.find((layout) =>
    (!layout.gatedByRollout || ads.dynamicSlotEnabled.value) && space >= heightNeededFor(layout)
  );
});

const topSlots = computed(() => highImpactAdLoaded.value ? [] : topLayout.value?.slots ?? []);

function heightNeededFor(layout: Layout) {
  return layout.slots.reduce((total, slot) => total + slot.height + slotGap, 0);
}

function measure() {
  height.value = asideRef.value?.clientHeight ?? 0;
}

// Changing slots reloads their ads, so wait for a resize to settle
const debouncedMeasure = debounce(measure, resizeSettleMs);
const observer = new ResizeObserver(debouncedMeasure.run);

function stopMeasuring() {
  observer.disconnect();
  debouncedMeasure.stop();
}

watch(asideRef, (aside) => {
  stopMeasuring();
  measure();
  if (aside) {
    observer.observe(aside);
  }
}, { flush: 'post' });

onBeforeUnmount(stopMeasuring);

// A new key means a new main ad, so any high impact ad went with the old one
watch(mainAdKey, () => highImpactAdLoaded.value = false);

watch(topLayout, (layout) => {
  logger.info(`Ad column layout is now '${layout?.name ?? "none"}' at ${height.value}px tall`);
});

watch(ads.adsWanted, (wanted) => {
  if (wanted) {
    ads.loadDynamicSlotRollout();
  }
}, { immediate: true });
</script>

<template>
  <div class="ad-aside" ref="aside" v-if="ads.adsEnabled.value">
    <div class="ad-container">
      <AdSlot
        v-for="slot in topSlots"
        :key="slot.containerId"
        :container-id="slot.containerId"
        :width="slot.width"
        :height="slot.height"
      />

      <AdSlot
        v-if="mainSlot"
        :key="mainAdKey"
        :container-id="mainSlot.containerId"
        :width="mainSlot.width"
        :height="mainSlot.height"
        :extra-sizes="mainSlot.extraSizes"
        :expanded="highImpactAdLoaded"
        :enable-high-impact="highImpactEligible"
        @high-impact-change="(loaded) => highImpactAdLoaded = loaded"
      />
    </div>
  </div>
</template>

<style lang="scss" scoped>
.ad-aside {
  position: relative;
  background-color: black;
  flex-shrink: 0;
  width: v-bind('adContainerWidth + "px"');
  height: 100%;
  overflow: hidden; // The ads can be too tall for a moment while the window shrinks

  box-shadow: inset 2px 0 rgba(black, 0.1);

  .ad-container {
    position: relative;
    z-index: 1;
    height: 100%;
    display: flex;
    align-items: center;
    flex-direction: column;
    justify-content: flex-end;
    gap: v-bind('slotGap + "px"');
  }
}
</style>
