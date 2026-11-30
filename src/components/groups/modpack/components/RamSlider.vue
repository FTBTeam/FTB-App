<script lang="ts" setup>
import {megabyteSize, prettyByteFormat} from '@/utils';
import {computed, onMounted, ref, watch} from 'vue';
import { InputNumber, UiToggle } from '@/components/ui';
import { useAppSettings } from '@/store/appSettingsStore.ts';
import { useDebouncedCommit } from '@/composables/useDebouncedCommit.ts';

const appSettingsStore = useAppSettings();

const {
  min = 1024, // Default minimum to 1GB
} = defineProps<{
  min?: number;
}>()

const value = defineModel<number>()
const sliderValue = ref(value.value ?? 1024); // Default to 1GB if not set

const step = 16;
const allowDangerous = ref(false)
const hidden = ref(true)

onMounted(() => {
  const maxRam = Math.min(1024 * 10, (appSettingsStore.systemHardware?.totalMemory ?? 0));
  if ((value?.value ?? 0) > maxRam) {
    allowDangerous.value = true;
  }
})

const emit = defineEmits<{
  (e: 'update', value: number): void
}>();

// Only keeps the slider in step with the model. Saving goes through commit() so it only happens on user changes,
// not whenever the parent hands us a new value.
watch(value, (newValue) => {
  if (!newValue) {
    return;
  }
  
  if (sliderValue.value !== newValue) {
    sliderValue.value = newValue;
  }
});

// Typing or clicking +/- changes the value on every step, so the number input waits for the user to stop before saving
const { commit, commitLater, flush: flushCommit } = useDebouncedCommit(() => {
  if (value.value) {
    emit('update', value.value);
  }
});

function releaseSlider() {
  hidden.value = true;
  if (sliderValue.value === value.value) {
    return;
  }

  value.value = sliderValue.value;
  commit();
}

function setFromInput(newValue: number) {
  value.value = newValue;
  commitLater();
}

function resetMax() {
  if ((value?.value ?? 0) > maxRam.value) {
    value.value = maxRam.value;
    commit();
  }
}

const maxRam = computed(() => {
  return allowDangerous.value ? (appSettingsStore.systemHardware?.totalMemory ?? 0) : Math.min(1024 * 10, appSettingsStore.systemHardware?.totalMemory ?? 0);
})

const valueAsByteReadable = computed(() => {
  return prettyByteFormat(Math.floor(parseInt((sliderValue.value ?? 0).toString()) * megabyteSize));
});

const valueAsPercentage = computed(() => {
  const v = parseInt(sliderValue.value?.toString() ?? "0");
  if (isNaN(v)) return 0;
  if (v == 0) return 6;

  return Math.min(Math.max(10, v / (maxRam.value ?? 0) * 100), 86);
});
</script>

<template>
 <div class="ram-slider">
   <div class="label">
     RAM Allocation
   </div>
   <div class="slider flex items-center gap-4  mb-1">
     <div class="slider-input relative flex flex-1 items-center">
       <div class="tooltip font-mono" :class="{'hide': hidden}" :style="`left: ${valueAsPercentage}%`">{{valueAsByteReadable}}</div>
       
       <input
         type="range"
         class="w-full"
         v-model.number="sliderValue"
         @focus="hidden = false"
         @blur="releaseSlider"
         @mouseup="releaseSlider"
         @mousedown="hidden = false"
         :min="min"
         :max="maxRam"
         :step="step"
         style="background-color: #8ab839"
         list="ram-markers"
       />

       <datalist id="ram-markers">
         <option v-for="i in Math.ceil(maxRam / 1024) + 1" :value="(i - 1) * 1024" />
       </datalist>
     </div>
     
     <div class="value-input gap-2 flex items-center">
       <InputNumber :model-value="value" @update:model-value="setFromInput" @blur="flushCommit" :min="min" :max="appSettingsStore.systemHardware?.totalMemory ?? 0" />
     </div>
   </div>
   
   <UiToggle class="mt-4" v-if="maxRam <= (appSettingsStore.systemHardware?.totalMemory ?? 0)" :align-right="true" label="Allow full ram allocation" v-model="allowDangerous" @input="resetMax" />
 </div>
</template>

<style lang="scss" scoped>
.tooltip {
  position: absolute;
  top: -2rem;
  left: 0;
  transform: translateX(-50%);
  padding: .2rem .5rem;
  background-color: black;
  border-radius: var(--border-radius);
  white-space: nowrap;
  transition: .2s opacity ease-in-out, .2s visibility ease-in-out;
  opacity: 0;
  visibility: hidden;
  
  &:not(.hide) {
    opacity: 1;
    visibility: visible;
  }
}
</style>