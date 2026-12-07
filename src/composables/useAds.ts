import { useAppSettings } from '@/store/appSettingsStore.ts';
import { computed, ref } from 'vue';
import { constants } from '@/core/constants.ts';
import {useAccountsStore} from "@/store/accountsStore.ts";

const adsHidden = ref(false);

export function useAds() {
  const isProd = constants.isProduction;
  const appSettingsStore = useAppSettings();
  const accountStore = useAccountsStore();
  
  const adsEnabled = computed(() => {
    if (adsHidden.value) {
      return false;
    }

    if (accountStore.isPremiumMember) {
      return false;
    }
    
    // Not premium? Okay, are we in dev and debug ads disabled?
    return !(!isProd && appSettingsStore.debugAdsDisabled);
  });
  
  return {
    adsEnabled,
    adsHidden
  }
}