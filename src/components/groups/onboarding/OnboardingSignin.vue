<script setup lang="ts">
import {UiButton} from "@/components/ui";
import {useAccountsStore} from "@/store/accountsStore.ts";
import Avatar from "@/components/layout/sidebar/Avatar.vue";
import {getMinecraftHead} from "@/utils/helpers/mcsHelpers.ts";
import {computed} from "vue";
import {faCheck, faCheckCircle} from "@fortawesome/free-solid-svg-icons";
import {FontAwesomeIcon} from "@fortawesome/vue-fontawesome";

const accountStore = useAccountsStore();

const sortedProfiles = computed(() => {
  const activeUuid = accountStore.mcActiveProfile?.uuid;
  return [...accountStore.mcProfiles].sort((a, b) => {
    if (a.uuid === activeUuid) return -1; // Active profile goes first
    if (b.uuid === activeUuid) return 1;

    return a.username.localeCompare(b.username);
  });
})

</script>

<template>
  <div class="flex flex-col items-center justify-center min-h-full">
    <div class="w-[670px] grid gap-8 py-8">
      <div>
        <h1 class="text-3xl mb-3 font-black">Sign in to play</h1>
        <p class="text-white/90">Use the Microsoft account that owns Minecraft: Java Edition. You can skip this and browse first; we'll ask again when you press Play.</p>
      </div>
      <UiButton v-if="!accountStore.mcProfiles.length" class="mb-6" type="primary" fullWidth @click="accountStore.openSignIn('MICROSOFT')">Sign in with Microsoft</UiButton>
      <UiButton v-else class="mb-6 border border-white/20" fullWidth @click="accountStore.openSignIn('MICROSOFT')">Add another account</UiButton>
      
      <div v-if="!accountStore.mcProfiles.length">
        <p class="text-lg font-bold mb-4">Your account(s) will show here once you've logged in</p>
        <div class="flex gap-4 items-center bg-black/40 rounded-lg p-4 border border-white/10">
          <div class="w-14 h-14 bg-white/30 rounded-lg animate-pulse"></div>
          <div class="flex-1">
            <div class="w-2/4 h-4 mb-2 bg-white/10 rounded-lg animate-pulse" style="animation-delay: 400ms"></div>
            <div class="w-1/4 h-4 bg-white/10 rounded-lg animate-pulse" style="animation-delay: 800ms"></div>
          </div>
        </div>
        <p class="mt-4 text-white/80">Don't have a Minecraft account? No problem, you can buy a copy on the <a class="text-blue-400 hover:text-blue-500 underline" target="_blank" rel="noopener noreferrer" href="https://www.minecraft.net/en-us/store/minecraft-java-bedrock-edition-pc?tabs=%7B%22details%22%3A0%7D">Minecraft Store</a></p>
      </div>
      
      <div class="grid gap-4" v-else>
        <p class="text-green-400 text-lg font-bold"><FontAwesomeIcon :icon="faCheckCircle" /> You're all signed in and ready to go!</p>
        
        <div v-for="(profile, k) in sortedProfiles" :key="k" class="flex gap-4 items-center bg-black/40 rounded-lg p-4 border border-white/10">
          <Avatar :url="getMinecraftHead(profile.uuid)" size="medium" />
          <div class="flex-1">
            <div class="select-text text-lg font-bold">{{ profile.username }}</div>
            <div class="select-text font-mono text-white/80">{{ profile.uuid }}</div>
          </div>
          <FontAwesomeIcon size="lg" class="text-blue-300" v-if="profile.uuid === accountStore.mcActiveProfile?.uuid" :icon="faCheck" />
        </div>
      </div>
    </div>
  </div>
</template>