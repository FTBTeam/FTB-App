<script setup lang="ts">
import { RouterView, useRouter } from 'vue-router';
import { useWsStore } from '@/store/wsStore.ts';
import TitleBar from './components/layout/TitleBar.vue';
import AdAside from './components/layout/AdAside.vue';
import Sidebar from '@/components/layout/sidebar/Sidebar.vue';
import { Loader } from '@/components/ui';
import GlobalComponents from './components/layout/GlobalComponents.vue';
import {computed, onMounted, onUnmounted, ref, watch} from 'vue';
import { alertController } from '@/core/controllers/alertController.ts';
import { useInstanceStore } from '@/store/instancesStore.ts';
import appPlatform from '@platform';
import {constants, storageKeys} from '@/core/constants.ts';
import { useAccountsStore } from '@/store/accountsStore.ts';
import { useAppSettings } from '@/store/appSettingsStore.ts';
import { useAppStore } from '@/store/appStore.ts';
import { createLogger } from '@/core/logger.ts';
import { retrying } from '@/utils/helpers/asyncHelpers.ts';
import {AppNotification} from "@/types.ts";
import {handleAction} from "@/core/protocol/protocolActions.ts";
import {button, dialog, dialogsController} from "@/core/controllers/dialogsController.ts";
import {sendMessage} from "@/core/websockets/websocketsApi.ts";
import {useAds} from "@/composables/useAds.ts";
import {useGlobalStore} from "@/store/globalStore.ts";

const logger = createLogger("App.vue")

const appStore = useAppStore();
const wsStore = useWsStore();
const appSettingsStore = useAppSettings();
const accountStore = useAccountsStore();
const router = useRouter()
const instanceStore = useInstanceStore();

const isMac = ref(false);
const startingSubprocess = ref(false)
const requiredDataLoading = ref(false)
const globalStore = useGlobalStore();

// Keep the ads out of the way of onboarding
const { adsHidden, adsWanted, ensureAdConsent } = useAds();
watch(() => globalStore.onboardingVisible, (show) => adsHidden.value = show);

const startupComplete = ref(false);

// Also runs if someone stops being premium while the app is open
watch(() => startupComplete.value && !globalStore.onboardingVisible && adsWanted.value, (ready) => {
  if (ready) {
    ensureAdConsent();
  }
});

onMounted(() => {
  logger.info("App started on ", constants.platform)
  startApplication().catch((e) => logger.error(e))

  startNetworkMonitor()
  appPlatform.utils.getOsType().then(e => isMac.value = e === "mac")

  // Remove the old one if needed (typically app restarts (soft))
  appStore.emitter.on("ws/message", refreshHandler)
})

onUnmounted(() => {
  appStore.emitter.off("ws/message", refreshHandler)
})

async function startApplication() {
  logger.debug(constants)
  
  let port = 13377;
  if (constants.isProduction) {
    logger.debug("Production mode, starting subprocess")
    startingSubprocess.value = true;
    try {
      const result = await retrying(async () => {
        const startResult = await appPlatform.app.startSubprocess();
        if (!startResult) {
          logger.debug("Failed to start the subprocess?")
          return null;
        }
        
        return startResult;
      }, 10)
      
      if (!result) {
        logger.error("Failed to start subprocess")
        alertController.error("Failed to start subprocess, please restart the app")
        return;
      }
      
      if ('failure' in result) {
        logger.error("The subprocess couldn't start", result.failure)
        showStartupFailure(result.failure)
        return;
      }
      
      wsStore.wsSecret = result.secret;
      port = result.port;
    } catch (e) {
      logger.error("Unable to start subprocess", e);
      alertController.error("Unable to start subprocess, please restart the app");
    } finally {
      startingSubprocess.value = false;
    }
  } else {
    logger.debug("Development mode, using default port")
  }
  
  logger.log("Starting websocket connection on port", port);
  wsStore.controller.setup(port, wsStore.wsSecret)
}

/**
 * The app can't run without the subprocess, so the only way out is to quit
 */
function showStartupFailure(message: string) {
  dialogsController.createDialog(dialog("The FTB App can't start")
    .withContent(message)
    .withType("error")
    .withCloseAction(() => appPlatform.frame.quit())
    .withButton(button("Quit")
      .withType("error")
      .withAction(() => appPlatform.frame.quit())
      .build())
    .build());
}

watch(() => wsStore.ready, (value) => {
  if (value) {
    requiredDataLoading.value = true;
    initAppLoad()
      .then(() => checkForFirstRun().catch((e) => logger.error(e)))
      .finally(() => {
        requiredDataLoading.value = false;
        startupComplete.value = true;
      })
  }
})

async function initAppLoad() {
  appPlatform.app.pingAsReady()
  await appSettingsStore.loadSettings();
  
  await Promise.all([
    accountStore.loadProfiles(),
    instanceStore.loadInstances()
  ])
  
  lookForNotifications().catch((e) => logger.error(e))
  
  appPlatform.app.getProtocolUrl()
    .then((protocolUrl) => {
      if (protocolUrl) {
        handleAction(protocolUrl)
      }
    })
}

function refreshHandler(data: any) {
  if (data?.type === "refreshInstancesRequest") {
    logger.info("Refreshing instances per request")
    instanceStore.loadInstances();
  }

  if (data?.type === "event.accounts.changed") {
    accountStore.loadProfiles().catch((e) => logger.error(e));
  }
}

async function checkForFirstRun() {
  if ((await sendMessage("storage.get", { key: storageKeys.firstLaunch })).response !== "true") {
    globalStore.setOnboardingVisible(true);
  }
}

function startNetworkMonitor() {
  if (!navigator.onLine) {
    alertController.warning("It looks like you've lost your internet connection, the app may not work as expected");
  }

  window.addEventListener("offline", () => {
    alertController.warning("It looks like you've lost your internet connection, the app may not work as expected");
  });

  window.addEventListener("online", () => {
    alertController.success("You're back online, the app should be working as expected");
  });
}

async function lookForNotifications() {
  try {
    const req = await fetch(`${constants.metaApi}/app/notifications`);
    const res = await req.json() as AppNotification[]
    if (!res || !req.ok || !Array.isArray(res)) {
      return;
    }
    
    const seenNotificationsRaw = localStorage.getItem("seenNotifications") ?? "[]"
    const seenNotifications = JSON.parse(seenNotificationsRaw) as string[]
    
    const newNotifications = res.filter(e => !seenNotifications.includes(e.id))
    if (newNotifications.length === 0) {
      return;
    }
    
    for (const notification of newNotifications) {
      alertController.warning(`${notification.title}\n${notification.description}`, {
        persistent: true,
        onClose: () => {
          // Update the seen notifications
          seenNotifications.push(notification.id)
          localStorage.setItem("seenNotifications", JSON.stringify(seenNotifications))
        }
      })
    }
  } catch (e) {
    logger.error("Failed to fetch notifications", e);
  }
}

const showSidebar = computed(() => !router.currentRoute.value.path.startsWith('/settings'))
</script>

<template>
  <div id="root" class="dark dark:bg-dark-bg-gray dark:text-white" :class="{'macos': isMac}">
    <title-bar />
    <div class="app-container">
      <main class="main">
        <div v-if="!wsStore.ready" class="flex items-center justify-center w-full">
          <Loader sub-title="Connecting to backend"  />
        </div>
        
        <template v-else>
          <sidebar v-if="showSidebar" />
          <div class="app-content relative">
            <router-view v-if="!requiredDataLoading" />
            <loader v-else />
          </div>
          <ad-aside />
        </template>
      </main>
    </div>

    <GlobalComponents />
  </div>
</template>

<style lang="scss" scoped>
.app-container {
  height: calc(100% - 2.5rem);
  position: relative;

  &.centered {
    display: flex;
    align-items: center;
    justify-content: center;

    .pushed-content {
      margin-top: -5rem;
    }
  }
}

main.main {
  position: relative;
  z-index: 1;
  display: flex;
  height: 100%;
}

.app-content {
  flex: 1;
  min-height: 100%;
  overflow-y: auto;
}

</style>