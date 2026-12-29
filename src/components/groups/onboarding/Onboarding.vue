<script setup lang="ts">
import {UiButton} from "@/components/ui";
import {computed, ref} from "vue";
import {useAccountsStore} from "@/store/accountsStore.ts";
import OnboardingSignin from "@/components/groups/onboarding/OnboardingSignin.vue";
import {faArrowLeft, faArrowRight, faCheck} from "@fortawesome/free-solid-svg-icons";
import OnboardingPrivacy from "@/components/groups/onboarding/OnboardingPrivacy.vue";
import OnboardingSettings from "@/components/groups/onboarding/OnboardingSettings.vue";
import OnboardingPacks from "@/components/groups/onboarding/OnboardingPacks.vue";
import {useModpackStore} from "@/store/modpackStore.ts";
import {useAppStore} from "@/store/appStore.ts";
import {isValidVersion, resolveArtwork} from "@/utils/helpers/packHelpers.ts";
import {defaultInstanceCategory, storageKeys} from "@/core/constants.ts";
import OnboardingPrivacyModal from "@/components/groups/onboarding/OnboardingPrivacyModal.vue";
import {sendMessage} from "@/core/websockets/websocketsApi.ts";
import appPlatform from "@platform";
import {useGlobalStore} from "@/store/globalStore.ts";
import {createLogger} from "@/core/logger.ts";
import {alertController} from "@/core/controllers/alertController.ts";
import {useAds} from "@/composables/useAds.ts";

// These are slightly lower quality, static versions of the original artwork.
const backgrounds = [
  "arcanum-institute.webp",
  "direwolf.webp",
  "evo-2.webp",
  "evo.webp",
  "genesis.webp",
  "legend-of-the-eyes.webp",
  "ocean-block-2.webp",
  "plexiglass.webp",
  "skies-2-expert.webp",
  "skies-2.webp",
  "skies.webp",
  "stoneblock-3.webp",
  "stoneblock-4.webp"
]

const selectedBackground = backgrounds[Math.floor(Math.random() * backgrounds.length)]

const logger = createLogger("Onboarding.vue");
const globalStore = useGlobalStore();

const accountStore = useAccountsStore();
const modpackStore = useModpackStore();
const appStore = useAppStore();
const {ensureAdConsent} = useAds();

const selectedPacks = ref<number[]>([]);
const finishing = ref(false);

const finishLabel = computed(() => {
  const count = selectedPacks.value.length;
  if (!count) {
    return "Finish";
  }

  return `Install ${count} pack${count === 1 ? '' : 's'} & finish`;
});

const allStages = ['welcome', 'privacy', 'sign-in', 'settings', 'pack-install'] as const;
type Stage = typeof allStages[number];

// Overwolf handles ad consent itself, so the privacy step is only needed on Electron
const stages: Stage[] = allStages.filter(e => e !== 'privacy' || !appPlatform.isOverwolf);
const showPrivacyModal = ref(false);

const stage = ref<Stage>('welcome');
const isLast = computed(() => stage.value === stages[stages.length - 1])
const currentIndex = computed(() => stages.indexOf(stage.value))

const steps = stages.slice(1);
const stepIndex = computed(() => currentIndex.value - 1);

// Which way the step body slides, so Back moves the opposite way to Next
const direction = ref<'forward' | 'back'>('forward');

const settingsBusy = ref(false);
const askingConsent = ref(false);
const footerLocked = computed(() => finishing.value || settingsBusy.value || askingConsent.value);

function isStepDone() {
  if (stage.value === 'sign-in') {
    return accountStore.mcProfiles.length > 0;
  }
  
  // Sign-in is the only conditionally skippable step.
  return true;
}

function back() {
  if (stage.value === stages[0]) {
    return;
  }
  
  direction.value = 'back';
  stage.value = stages[currentIndex.value - 1]
}

// Does nothing if they've already answered. If it fails we carry on, as the app asks again after onboarding
async function askForConsent() {
  askingConsent.value = true;
  await ensureAdConsent();
  askingConsent.value = false;
}

async function skip() {
  if (stage.value === stages[stages.length - 1]) {
    return;
  }

  if (stage.value === 'privacy') {
    await askForConsent();
  }

  direction.value = 'forward';
  stage.value = stages[currentIndex.value + 1];
}

async function finish() {
  finishing.value = true;
  const queued: string[] = [];
  try {
    for (const packId of selectedPacks.value) {
      const pack = await modpackStore.getModpack(packId, "ftb");
      if (!pack) {
        continue;
      }
      
      const versions = [...pack.versions].sort((a, b) => b.id - a.id);
      const version = versions.find(e => isValidVersion(e.type, "release")) ?? versions.find(e => isValidVersion(e.type, "all"));
      if (!version) {
        continue;
      }

      await appStore.controllers.install.requestInstall({
        id: pack.id,
        version: version.id,
        name: pack.name,
        logo: resolveArtwork(pack),
        private: pack.private ?? false,
        categoryId: defaultInstanceCategory,
        provider: "ftb",
      }, false);
      queued.push(pack.name);
    }
  } finally {
    finishing.value = false;
  }

  // One alert for the lot, rather than one per pack
  if (queued.length === 1) {
    alertController.info(`${queued[0]} queued for installation`);
  } else if (queued.length > 1) {
    alertController.info(`${queued.length} packs queued for installation`);
  }

  if (queued.length < selectedPacks.value.length) {
    alertController.warning("Some packs couldn't be queued, you can install them from the app instead");
  }

  close();
}

// Returning users skip the steps, but still need to have seen the privacy notice at some point
async function skipOnboarding() {
  if (appPlatform.isOverwolf) {
    close();
    return;
  }

  const {response: accepted} = await sendMessage("storage.get", {key: storageKeys.firstLaunch});
  if (accepted !== "true") {
    showPrivacyModal.value = true;
    return;
  }

  close();
}

async function acceptPrivacy() {
  await askForConsent();
  showPrivacyModal.value = false;
  close();
}

async function close() {
  try {
    await sendMessage("storage.put", {key: storageKeys.firstLaunch, value: "true"});
  } catch (e) {
    // Still let them into the app, they'll just see onboarding again next launch
    logger.error("Failed to save first launch flag", e);
  }

  globalStore.setOnboardingVisible(false);
}
</script>

<template>
  <div class="fixed left-0 w-full z-50 bg-dark-bg-gray onboarding grid grid-rows-1" :style="`background-image: url('https://cdn.feed-the-beast.com/app/assets/onboarding/${selectedBackground}')`">
    <div class="bg-dark-bg-gray/80 h-full transition-colors backdrop-blur-md relative overflow-hidden">
      <Transition :name="`step-${direction}`">
        <div :key="stage" class="absolute inset-0 overflow-y-auto" :class="{'pb-(--footer-height)': stage !== 'welcome'}">
          <div v-if="stage === 'welcome'" class="p-20 flex flex-col gap-12 justify-center h-full">
            <img draggable="false" src="/assets/images/branding/ftb-logo-full.svg" width="160" />
            <div>
              <h1 class="text-5xl leading-14 font-black">Quest, Adventure, Tech,<br/>we have it all!</h1>
              <p class="text-lg max-w-2/4 mt-4 leading-8">Ready to start your next adventure? Let's jump right into it, we just have a few setup steps for you to complete first.</p>
            </div>
      
            <div class="flex flex-col gap-4 items-start">
              <UiButton type="primary" size="large" class="font-bold! text-xl! px-12!" @click="skip()">
                Get started
              </UiButton>
      
              <button class="text-blue-400 hover:text-blue-500 underline cursor-pointer" @click="skipOnboarding()">
                I've used the FTB App before
              </button>
            </div>
      
            <p>By continuing you agree to the <a class="text-blue-400 hover:text-blue-500 underline" target="_blank" rel="noopener noreferrer" href="https://feed-the-beast.com/policies/terms-and-conditions">Terms and Conditions</a> and <a href="https://feed-the-beast.com/policies/privacy-notice" class="text-blue-400 hover:text-blue-500 underline" target="_blank" rel="noopener noreferrer">Privacy Policy</a></p>
          </div>
          <OnboardingPrivacy v-else-if="stage === 'privacy'" />
          <OnboardingSignin v-else-if="stage === 'sign-in'" />
          <OnboardingSettings v-else-if="stage === 'settings'" v-model:busy="settingsBusy" />
          <OnboardingPacks v-else-if="stage === 'pack-install'" v-model="selectedPacks" />
        </div>
      </Transition>

      <Transition name="footer">
        <div v-if="stage !== 'welcome'" class="absolute inset-x-0 bottom-0 z-10 h-(--footer-height) bg-black/10 backdrop-blur border-t border-t-white/20 flex items-center justify-between px-8">
          <UiButton type="ghost" :icon="faArrowLeft" :disabled="footerLocked" @click="back()">Back</UiButton>
          <div class="flex text-white/80 items-center gap-6">
            <div class="flex gap-2">
              <div v-for="(_, k) in steps" :key="k" class="w-4 h-1 bg-white/20 rounded-full transition-[width,background]" :class="{'bg-blue-400!': stepIndex >= k, 'w-12': stepIndex === k}"></div>
            </div>
            <div>Step {{stepIndex + 1}} of {{steps.length}}</div>
          </div>
          <UiButton v-if="isLast" :icon="faCheck" type="primary" :working="finishing" @click="finish()">{{ finishLabel }}</UiButton>
          <UiButton v-else-if="!isStepDone()" :disabled="footerLocked" @click="skip()">Skip for now</UiButton>
          <UiButton v-else :icon="faArrowRight" type="primary" :working="askingConsent" :disabled="footerLocked" @click="skip()">Next</UiButton>
        </div>
      </Transition>
    </div>

    <OnboardingPrivacyModal :open="showPrivacyModal" :working="askingConsent" @accepted="acceptPrivacy()" @closed="showPrivacyModal = false" />
  </div>
</template>

<style lang="scss" scoped>
.onboarding {
  --titlebar: 2.5rem;
  --footer-height: 5.5rem;
  top: var(--titlebar);
  height: calc(100vh - var(--titlebar));

  background: #1c1c1c center / cover no-repeat;
}

.step-forward-enter-active,
.step-forward-leave-active,
.step-back-enter-active,
.step-back-leave-active {
  transition: opacity .3s ease, transform .3s ease;
}

.step-forward-enter-from,
.step-back-leave-to {
  opacity: 0;
  transform: translateX(3rem);
}

.step-forward-leave-to,
.step-back-enter-from {
  opacity: 0;
  transform: translateX(-3rem);
}

.step-forward-leave-active,
.step-back-leave-active {
  pointer-events: none;
}

.footer-enter-active,
.footer-leave-active {
  transition: transform .35s ease;
}

.footer-enter-from,
.footer-leave-to {
  transform: translateY(100%);
}

@media (prefers-reduced-motion: reduce) {
  .step-forward-enter-active,
  .step-forward-leave-active,
  .step-back-enter-active,
  .step-back-leave-active {
    transition: opacity .2s ease;
  }

  .step-forward-enter-from,
  .step-forward-leave-to,
  .step-back-enter-from,
  .step-back-leave-to {
    transform: none;
  }

  .footer-enter-active,
  .footer-leave-active {
    transition: none;
  }
}
</style>