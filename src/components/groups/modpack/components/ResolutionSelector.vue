<script setup lang="ts">
import {InputNumber} from "@/components/ui";
import {computed, onMounted, ref} from "vue";
import {UiSelectOption} from "@/components/ui/select/UiSelect.ts";
import {computeAspectRatio} from "@/utils";
import {faTv} from "@fortawesome/free-solid-svg-icons";
import {FontAwesomeIcon} from "@fortawesome/vue-fontawesome";
import platform from '@platform';
import UiSelectSingle from "@/components/ui/select/UiSelectSingle.vue";
import {useDebouncedCommit} from "@/composables/useDebouncedCommit.ts";

export type ResolutionValue = {
  fullScreen: boolean;
  width: number;
  height: number;
}

const model = defineModel<ResolutionValue>({default: () => ({
  fullScreen: false,
  width: 1280,
  height: 720
})});

const screenDimension = ref({
  width: 1280,
  height: 720
})

onMounted(() => {
  platform.utils.getScreenSize().then(dim => screenDimension.value = dim);
})

const { hideTitle = false } = defineProps<{
  hideTitle?: boolean;
}>();

const emit = defineEmits<{
  (e: 'update', value: ResolutionValue): void;
}>();

const customKey = 'custom';
const customPicked = ref(false);

function set(changes: Partial<ResolutionValue>) {
  model.value = {...model.value, ...changes};
}

const { commit, commitLater, flush: flushCommit } = useDebouncedCommit(() => emit('update', model.value));

function setSize(changes: Pick<Partial<ResolutionValue>, 'width' | 'height'>) {
  set(changes);

  // Don't save a blank or zero size while the user is still typing one
  if (model.value.width > 0 && model.value.height > 0) {
    commitLater();
  }
}

function setFullScreen(fullScreen: boolean) {
  if (model.value.fullScreen === fullScreen) return;

  set({fullScreen});
  commit();
}

function selectSize(id: string) {
  if (!id) return;

  if (id === customKey) {
    customPicked.value = true;
    return;
  }

  customPicked.value = false;
  const [ width, height ] = id.split('|');

  set({width: parseInt(width), height: parseInt(height)});
  commit();
}

const commonResolutions = [
  [854, 480], [1280, 720], [1366, 768], [1600, 900],
  [1920, 1080], [2560, 1440], [3840, 2160]
].reverse();

const sizeOptions = computed(() => {
  const {width, height} = screenDimension.value || { width: 1280, height: 720 };
  const screenKey = `${width}|${height}`;

  const options: UiSelectOption<{aspect?: string}>[] = [{
    key: screenKey,
    value: `Match my screen (${width} × ${height})`
  }];

  const presets = commonResolutions
    .filter(([w, h]) => w <= width && h <= height && `${w}|${h}` !== screenKey);

  for (const [w, h] of presets) {
    options.push({
      key: `${w}|${h}`,
      value: `${w} × ${h}`,
      aspect: computeAspectRatio(w, h)
    })
  }

  options.push({key: customKey, value: 'Custom size…'});
  return options;
});

const matchedSizeKey = computed(() => {
  const key = `${model.value.width}|${model.value.height}`;
  return sizeOptions.value.some(e => e.key === key) ? key : null;
});

const isCustom = computed(() => customPicked.value || !matchedSizeKey.value);
const selectedSizeKey = computed(() => isCustom.value ? customKey : matchedSizeKey.value!);
</script>

<template>
  <div>
    <h2 v-if="!hideTitle" class="text-lg mb-4 font-bold">
      <FontAwesomeIcon :icon="faTv" class="mr-2" />
      Resolution / Display Settings
    </h2>

    <div class="mb-4">
      <div class="flex flex-wrap items-end gap-4">
        <div>
          <div class="inline-block text-sm font-bold uppercase text-white/80 mb-2">Display</div>
          <div class="flex rounded-lg border border-white/30 overflow-hidden" role="radiogroup" aria-label="Display mode">
            <button
              v-for="option in [{label: 'Windowed', fullScreen: false}, {label: 'Fullscreen', fullScreen: true}]"
              :key="option.label"
              type="button"
              role="radio"
              :aria-checked="model.fullScreen === option.fullScreen"
              class="px-4 py-2 transition-colors duration-200"
              :class="model.fullScreen === option.fullScreen ? 'bg-blue-500 text-white' : 'text-white/80 hover:bg-white/10 cursor-pointer'"
              @click="setFullScreen(option.fullScreen)"
            >
              {{ option.label }}
            </button>
          </div>
        </div>

        <UiSelectSingle v-if="!model.fullScreen" placement="bottom-start" label="Window size" :min-width="260" :options="sizeOptions" :model-value="selectedSizeKey" @update:model-value="selectSize">
          <template #option="{ option, clazz, isItem }">
            <div :class="clazz" class="flex justify-between items-center">
              <span :class="{'inline-block mr-6 text-white': !isItem}">{{ option.value }}</span>
              <span class="text-muted">{{ option.aspect }}</span>
            </div>
          </template>
        </UiSelectSingle>
      </div>

      <div v-if="!model.fullScreen && isCustom" class="flex items-end gap-3 mt-4">
        <InputNumber input-class="w-[100px]" label="Width" hide-buttons :min="1" :model-value="model.width" @update:model-value="(width: number) => setSize({width})" @blur="flushCommit" />
        <span class="pb-2 text-white/60">×</span>
        <InputNumber input-class="w-[100px]" label="Height" hide-buttons :min="1" :model-value="model.height" @update:model-value="(height: number) => setSize({height})" @blur="flushCommit" />
        <span class="pb-2 text-sm text-white/60">px</span>
      </div>

      <p v-if="model.fullScreen" class="mt-3 text-sm text-white/60">Minecraft opens fullscreen at your monitor's resolution.</p>
    </div>
  </div>
</template>
