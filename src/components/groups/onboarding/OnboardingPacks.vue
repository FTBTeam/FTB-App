<script setup lang="ts">
import {onMounted, ref} from "vue";
import {useModpackStore} from "@/store/modpackStore.ts";
import {toggleBeforeAndAfter} from "@/utils/helpers/asyncHelpers.ts";
import {Loader, Message} from "@/components/ui";
import PackPreview from "@/components/groups/modpack/PackPreview.vue";

// Pack ids to install when onboarding finishes
const selected = defineModel<number[]>({default: () => []});

const modpackStore = useModpackStore();
const loading = ref(false);

onMounted(() => toggleBeforeAndAfter(() => modpackStore.getFeaturedPacks(), v => loading.value = v));

function setSelected(id: number, value: boolean) {
  selected.value = value
    ? [...selected.value, id]
    : selected.value.filter(e => e !== id);
}
</script>

<template>
  <div class="flex flex-col items-center justify-center min-h-full">
    <div class="w-[670px] grid gap-8 py-8">
      <div>
        <h1 class="text-3xl mb-3 font-black">Pick something to play</h1>
        <p class="text-white/90">Select any packs you'd like and we'll start installing them when you finish. Click a pack to read more about it. You can always find more later.</p>
      </div>

      <Loader v-if="loading" />
      <Message v-else-if="!modpackStore.featuredPackIds.length" type="warning">
        <p>We couldn't load the featured packs right now. You can browse them from the app once you're done.</p>
      </Message>
      <div v-else>
        <PackPreview
          v-for="packId in modpackStore.featuredPackIds"
          :key="packId"
          :pack-id="packId"
          provider="ftb"
          selectable
          :selected="selected.includes(packId)"
          @update:selected="(value: boolean) => setSelected(packId, value)"
        />
      </div>
    </div>
  </div>
</template>
