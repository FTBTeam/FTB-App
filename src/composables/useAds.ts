import { computed, ref } from 'vue';
import {useAccountsStore} from "@/store/accountsStore.ts";
import { createLogger } from '@/core/logger.ts';
import { isInRollout } from '@/core/rollout.ts';
import appPlatform from '@platform';
import {useDevStore} from "@/store/devStore.ts";

const logger = createLogger("useAds.ts");

export const adContainerWidth = 440;

// Shared by every useAds() caller, so this has to live outside the function
const adsHidden = ref(false);
const adConsentChecked = ref(false);
const dynamicSlotRollout = ref(false);

const adsWanted = computed(() => !useAccountsStore().isPremiumMember && useDevStore().ads.enabled);

async function ensureAdConsent() {
  // No ads means there's nothing to ask about
  if (adConsentChecked.value || !adsWanted.value) {
    return;
  }

  try {
    await appPlatform.app.cpm.ensureFirstLayer();
    adConsentChecked.value = true;
  } catch (e) {
    logger.error("CMP first layer check failed, ads will stay off until it can be retried", e);
    window.addEventListener("online", ensureAdConsent, { once: true });
  }
}

async function manageAdConsent() {
  await appPlatform.app.cpm.openWindow('purposes');
  if (!adConsentChecked.value) {
    window.addEventListener("focus", ensureAdConsent, { once: true });
  }
}

async function loadDynamicSlotRollout() {
  dynamicSlotRollout.value = await isInRollout("adsDynamicSlot");
}

export function useAds() {
  const devStore = useDevStore();

  const consentReady = computed(() => appPlatform.isOverwolf || adConsentChecked.value);
  const adsEnabled = computed(() => !adsHidden.value && consentReady.value && adsWanted.value);

  // Width for overlays so they never cover the ads
  const contentWidth = computed(() => adsEnabled.value ? `calc(100vw - ${adContainerWidth}px)` : '100vw');

  const dynamicSlotEnabled = computed(() => {
    const override = devStore.ads.dynamicSlot;
    return override === 'flag' ? dynamicSlotRollout.value : override === 'on';
  });

  return {
    adsEnabled,
    contentWidth,
    dynamicSlotEnabled,
    loadDynamicSlotRollout,
    adsWanted,
    adsHidden,
    ensureAdConsent,
    manageAdConsent,
  }
}