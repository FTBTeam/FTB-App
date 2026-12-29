<script setup lang="ts">
import appPlatform from "@platform";
import {Modal, UiButton} from "@/components/ui";
import PrivacyNoticeContent from "@/components/groups/onboarding/PrivacyNoticeContent.vue";

// The privacy step without the rest of onboarding, for returning users who skip straight past it
const {open, working = false} = defineProps<{
  open: boolean;
  working?: boolean;
}>();

const emit = defineEmits<{
  (e: 'accepted'): void;
  (e: 'closed'): void;
}>();
</script>

<template>
  <Modal :open="open" title="Ads & Privacy" @closed="emit('closed')">
    <div class="grid gap-4">
      <p class="text-white/80">The FTB App uses ads to support our high-quality Modpacks, Mods and this app!</p>
      <PrivacyNoticeContent />
    </div>

    <template #footer>
      <div class="flex gap-4 justify-end">
        <UiButton @click="appPlatform.app.cpm.openWindow('purposes')">Manage ads</UiButton>
        <UiButton type="success" :working="working" @click="emit('accepted')">Accept</UiButton>
      </div>
    </template>
  </Modal>
</template>
