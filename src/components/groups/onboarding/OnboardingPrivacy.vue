<script setup lang="ts">
import AdsPreview from "@/components/groups/onboarding/AdsPreview.vue";
import appPlatform from "@platform";
import {UiButton} from "@/components/ui";
import PrivacyNoticeContent from "@/components/groups/onboarding/PrivacyNoticeContent.vue";

function showManageWindow(tab: 'purposes' | 'features' | 'vendors' = 'purposes') {
  appPlatform.app.cpm.openWindow(tab);
}
</script>

<template>
  <div class="flex flex-col min-h-full justify-center items-center gap-16 overflow-x-clip">
    <div class="w-[670px] text-lg mb-8">
      <h1 class="text-3xl leading-14 font-black">Ads & Privacy</h1>
      <h2 class="text-white/80">The FTB App uses ads to support our high-quality Modpacks, Mods and this app!</h2>
      
      <div class="grid gap-4 mt-8">
        <PrivacyNoticeContent />
        <UiButton class="border border-white/20" @click="showManageWindow()">Manage ads</UiButton>
      </div>
    </div>
    
    <AdsPreview />
  </div>
</template>
