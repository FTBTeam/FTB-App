<script setup lang="ts">
import {computed, onMounted, ref, watch} from "vue";
import {useInstanceStore} from "@/store/instancesStore.ts";
import {useAppSettings} from "@/store/appSettingsStore.ts";
import {useAppStore} from "@/store/appStore.ts";
import {FontAwesomeIcon} from "@fortawesome/vue-fontawesome";
import {faCheck, faFolderOpen, faPen} from "@fortawesome/free-solid-svg-icons";
import {Loader, UiButton} from "@/components/ui";
import RamSlider from "@/components/groups/modpack/components/RamSlider.vue";
import ResolutionSelector, {ResolutionValue} from "@/components/groups/modpack/components/ResolutionSelector.vue";
import ReleaseChannelSelector from "@/components/groups/modpack/components/ReleaseChannelSelector.vue";
import appPlatform from "@platform";
import {sendMessage} from "@/core/websockets/websocketsApi.ts";
import {alertController} from "@/core/controllers/alertController.ts";
import {InstanceSettings, MoveInstancesHandlerReply} from "@/core/types/javaApi";
import {megabyteSize, prettyByteFormat} from "@/utils";

const instanceStore = useInstanceStore();
const appSettingsStore = useAppSettings();
const appStore = useAppStore();

// We don't want to allow moving instances that requires actually moving. We only want to relocate the path if no instances exist.
const hasInstances = computed(() => instanceStore.instances.length > 0)

const settings = computed(() => appSettingsStore.rootSettings);
const editing = ref<'memory' | 'window' | null>(null);
const movingLocation = defineModel<boolean>('busy', {default: false});

function toggleEditing(row: 'memory' | 'window') {
  editing.value = editing.value === row ? null : row;
}

// TODO: Fix this being needed due to: RamSlider only emits its update once its v-model has changed, and ResolutionSelector
//       mutates the object it's given, so neither can be handed the store's settings directly.
const memory = ref(0);
watch(() => settings.value?.instanceDefaults.memory, (value) => memory.value = value ?? 0, {immediate: true});

// TODO: Some of this is duplicating work from the main settings pain.
const resolution = ref<ResolutionValue>({width: 0, height: 0, fullScreen: false});
watch(() => settings.value?.instanceDefaults, (defaults) => {
  if (!defaults) return;
  resolution.value = {width: defaults.width, height: defaults.height, fullScreen: defaults.fullscreen};
}, {immediate: true});

const updateChannel = computed({
  get: () => settings.value?.instanceDefaults.updateChannel ?? 'release',
  set: (value: string) => saveInstanceDefaults({updateChannel: value}),
});

const windowSummary = computed(() => {
  const defaults = settings.value?.instanceDefaults;
  if (!defaults) return '';
  return defaults.fullscreen ? 'Fullscreen' : `${defaults.width} × ${defaults.height}`;
});

onMounted(async () => {
  if (!appSettingsStore.rootSettings) {
    await appSettingsStore.loadSettings();
  }
})

// Memory settings are in megabytes
function formatMemory(megabytes: number) {
  return prettyByteFormat(megabytes * megabyteSize);
}

const systemMemory = computed(() => {
  const total = appSettingsStore.systemHardware?.totalMemory;
  return total ? formatMemory(total) : null;
})

async function saveInstanceDefaults(changes: Partial<InstanceSettings>) {
  if (!settings.value) {
    return;
  }

  const current = settings.value.instanceDefaults;
  if (Object.entries(changes).every(([key, value]) => current[key as keyof InstanceSettings] === value)) {
    return;
  }

  await appSettingsStore.saveSettings({
    ...settings.value,
    instanceDefaults: {
      ...current,
      ...changes
    }
  });
}

function saveResolution(value: ResolutionValue) {
  if (!value.width || !value.height) {
    return;
  }

  saveInstanceDefaults({width: value.width, height: value.height, fullscreen: value.fullScreen});
}

// TODO: Duplicated
async function changeLocation() {
  if (!settings.value || hasInstances.value) {
    return;
  }

  const location = await new Promise<string | null>(resolve => {
    appPlatform.io.selectFolderDialog(settings.value!.instanceLocation, resolve);
  });

  if (!location || location === settings.value.instanceLocation) {
    return;
  }

  movingLocation.value = true;
  try {
    const result = await new Promise<MoveInstancesHandlerReply>(resolve => {
      const onMessage = (data: any) => {
        if (data?.type !== "moveInstancesReply" || data.state === "processing") return;

        appStore.emitter.off("ws/message", onMessage);
        resolve(data as MoveInstancesHandlerReply);
      }

      appStore.emitter.on("ws/message", onMessage);
      sendMessage("moveInstances", {newLocation: location}).then(reply => {
        // Validation failures come back as the only reply
        if (reply.state === "error") {
          appStore.emitter.off("ws/message", onMessage);
          resolve(reply);
        }
      });
    });

    if (result.state !== "success") {
      alertController.error(result.error || "Failed to change where packs install to");
      return;
    }

    await appSettingsStore.loadSettings();
  } finally {
    movingLocation.value = false;
  }
}
</script>

<template>
  <div class="flex flex-col items-center justify-center min-h-full">
    <div class="w-[670px] grid gap-8 py-8">
      <div>
        <h1 class="text-3xl mb-3 font-black">We've set things up for you</h1>
        <p class="text-white/90">Based on this PC. Change anything now, or later in Settings.</p>
      </div>

      <div v-if="settings" class="bg-black/40 rounded-lg border border-white/10 divide-y divide-white/10">
        <div class="setup-row">
          <div class="setup-icon text-green-400 bg-green-400/15"><FontAwesomeIcon :icon="faCheck" /></div>
          <div class="flex-1">
            <p class="font-bold">Java is handled automatically</p>
            <p class="setup-desc">The right version is downloaded for each pack. Nothing to install.</p>
          </div>
        </div>

        <div class="setup-row flex-wrap">
          <div class="setup-icon text-green-400 bg-green-400/15"><FontAwesomeIcon :icon="faCheck" /></div>
          <div class="flex-1">
            <p class="font-bold">Memory per game</p>
            <p class="setup-desc">
              <template v-if="systemMemory">Your PC has {{ systemMemory }}. </template>You can also change this for each pack.
            </p>
          </div>
          <button class="setup-value" :class="{'is-editing': editing === 'memory'}" @click="toggleEditing('memory')">
            {{ formatMemory(settings.instanceDefaults.memory) }}
            <FontAwesomeIcon :icon="faPen" class="setup-edit" />
          </button>

          <RamSlider
            v-if="editing === 'memory'"
            class="w-full mt-2"
            v-model="memory"
            @update="(value: number) => saveInstanceDefaults({memory: value})"
          />
        </div>

        <div class="setup-row flex-wrap">
          <div class="setup-icon text-green-400 bg-green-400/15"><FontAwesomeIcon :icon="faCheck" /></div>
          <div class="flex-1">
            <p class="font-bold">Game window</p>
            <p class="setup-desc">The size Minecraft opens at.</p>
          </div>
          <button class="setup-value" :class="{'is-editing': editing === 'window'}" @click="toggleEditing('window')">
            {{ windowSummary }}
            <FontAwesomeIcon :icon="faPen" class="setup-edit" />
          </button>

          <ResolutionSelector
            v-if="editing === 'window'"
            class="w-full mt-2"
            hide-title
            v-model="resolution"
            @update="saveResolution"
          />
        </div>

        <div class="setup-row">
          <div class="setup-icon text-green-400 bg-green-400/15"><FontAwesomeIcon :icon="faCheck" /></div>
          <div class="flex-1">
            <p class="font-bold">Pack updates</p>
            <p class="setup-desc">Which updates we let you know about. Release is the most stable.</p>
          </div>
          <ReleaseChannelSelector class="shrink-0" v-model="updateChannel" />
        </div>

        <div class="setup-row flex-wrap">
          <div class="setup-icon text-green-400 bg-green-400/15"><FontAwesomeIcon :icon="faCheck" /></div>
          <div class="flex-1">
            <p class="font-bold">Packs install to</p>
            <p v-if="hasInstances" class="setup-desc">You already have packs here. You can move them from Settings.</p>
          </div>

          <div class="w-full flex items-center gap-3 pl-13">
            <div class="flex-1 min-w-0 px-3 py-2 rounded-md bg-black/30 border border-white/15 font-mono text-sm text-white/80 truncate select-text" :title="settings.instanceLocation">
              {{ settings.instanceLocation }}
            </div>
            <UiButton v-if="!hasInstances" :icon="faFolderOpen" :working="movingLocation" @click="changeLocation">Change</UiButton>
          </div>
        </div>
      </div>
      <Loader v-else />
    </div>
  </div>
</template>

<style lang="scss" scoped>
.setup-row {
  display: flex;
  align-items: center;
  gap: 1rem;
  padding: 1rem 1.25rem;
}

.setup-icon {
  display: grid;
  place-items: center;
  flex-shrink: 0;
  width: 2.25rem;
  height: 2.25rem;
  border-radius: 999px;
}

.setup-desc {
  font-size: .875rem;
  color: rgb(255 255 255 / .7);
}

.setup-value {
  display: flex;
  align-items: center;
  gap: .6rem;
  flex-shrink: 0;
  font-size: 1.25rem;
  font-weight: 800;
  cursor: pointer;

  .setup-edit {
    font-size: .8rem;
    color: rgb(255 255 255 / .4);
    transition: color .15s ease-in-out;
  }

  &:hover .setup-edit,
  &.is-editing .setup-edit {
    color: var(--color-blue-400);
  }
}
</style>
