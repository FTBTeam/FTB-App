<script setup lang="ts">
import appPlatform from "@platform";

function showManageWindow(tab: 'purposes' | 'features' | 'vendors' = 'purposes') {
  appPlatform.app.cpm.openWindow(tab);
}
</script>

<!-- Shared by the onboarding privacy step and the quick privacy modal -->
<template>
  <p>
    In order to deliver ads that are relevant for you, trusted <a class="text-blue-400 hover:text-blue-500 underline cursor-pointer" @click.prevent="showManageWindow('vendors')">ad vendors</a>
    store and/or access information on your computer, and process personal data such as IP address and cookies.
  </p>
  <p>
    Ads are managed and provided by <a target="_blank" class="text-blue-400 hover:text-blue-500 underline" href="https://www.overwolf.com/">Overwolf</a> with the purposes of: storing and/or accessing information on a device,
    personalised ads and content, ad and content measurement, audience insights and product development.
  </p>
</template>
