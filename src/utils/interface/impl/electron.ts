import ElectronOverwolfInterface from '../electron-overwolf-interface.ts';
import { handleAction } from '@/core/protocol/protocolActions.ts';
import { getAppHome } from '@/utils/nuturalHelpers.ts';
import { retrying } from '@/utils/helpers/asyncHelpers.ts';
import dayjs from "dayjs";

const { os, path } = window.nodeUtils;

export type Arg = string | {
  key?: string;
  value: string;
  filter: { 
    os?: string[] | string;
    arch?: string[] | string;
  }
}

export type MetaData = {
  appVersion: string;
  commit: string;
  branch: string;
  released: number;
  runtime: {
    version: string;
    jar: string;
    env: Arg[];
    jvmArgs: Arg[];
  };
}

const appHome = getAppHome(os.platform(), os.homedir(), path.join);

const metaData = window.nodeUtils.app.getMetaData();
console.info("Metadata", metaData)

const licenses = window.nodeUtils.app.getLicenses();

const licensesData: any = licenses.frontend;
const javaLicensesData: any = licenses.java;

const Electron: ElectronOverwolfInterface = {
  isElectron: true,
  isOverwolf: false,
  
  config: {
    version: metaData.appVersion ?? 'Missing Version File',
    commit: metaData.commit ?? 'Missing Version File',
    dateCompiled: metaData.released ?? dayjs().unix(),
    branch: metaData.branch ?? 'release'
  },

  // Tools
  utils: {
    openUrl(url: string) {
      window.ipcRenderer.send('action/open-link', url);
    },

    async getOsArch() {
      return await window.ipcRenderer.invoke("os/arch");
    },
    
    async getOsType() {
      return await window.ipcRenderer.invoke("os/platform");
    },

    async getPlatformVersion() {
      return process.versions.electron;
    },
    
    crypto: {
      randomUUID(): string {
        // This is a web function, not a node function
        return crypto.randomUUID();
      }
    },
    
    openDevTools() {
      window.ipcRenderer.send('action/open-dev-tools');
    },
    
    async getScreenSize() {
      const { width, height } = await window.ipcRenderer.invoke('getScreenSize');
      return { width, height };
    }
  },

  // Actions
  actions: {
    // Obviously do nothing
    changeExitOverwolfSetting() {},    

    onAppReady() {
      console.debug("Interface has been told the app is ready")
      window.ipcRenderer.send('event/app-ready');
    },

    uploadClientLogs() {},

    restartApp() {
      console.debug("Restarting app")
      // Restart the electron app
      window.ipcRenderer.send('action/reload-main-window');
    }
  },

  // Clipboard
  cb: {
    copy(e: string) {
      window.ipcRenderer.send("action/write-to-clipboard", e);
    },
  },

  // Frame / Chrome / Window / What ever you want to call it
  frame: {
    close() {
      window.ipcRenderer.send('action/control-window', { action: 'close' });
    },
    min() {
      window.ipcRenderer.send('action/control-window', { action: 'minimize' });
    },
    max() {
      window.ipcRenderer.send('action/control-window', { action: 'maximize' });
    },

    quit() {
      window.ipcRenderer.send('action/quit-app');
    },

    // we don't need this on electron because it's not silly
    async getWindowId() {
      return ""
    },
    handleDrag() {},
    setSystemWindowStyle(enabled) {
      window.ipcRenderer.invoke('setSystemWindowStyle', enabled);
    }
  },

  // IO
  io: {
    selectFolderDialog(startPath, cb) {
      window.ipcRenderer
        .invoke('action/select-folder', startPath)
        .then((dir) => cb(dir))
        .catch((e) => {
          console.warn("Failed to select folder from the system", e)
          cb(null)
        });
    },

    selectFileDialog(filter, cb) {
      window.ipcRenderer
        .invoke('action/select-file', filter)
        .then((dir) => {
          cb(dir);
        })
        .catch((e) => {
          console.warn("Failed to select file from the system", e)
          cb(null)
        });
    },
    
    openFinder(path: string): Promise<boolean> {
      return window.ipcRenderer.invoke('action/open-finder', path);
    },
    
    pathJoin(...paths: string[]) {
      return path.join(...paths);
    },
    
    appHome() {
      return appHome;
    }
  },
  
  app: {
    async appData(): Promise<string> {
      return path.join(appHome, 'bin');
    },
    async startSubprocess() {
      try {
        return await retrying(async () => {
          // Main works out the runtime and what to run, see electron/subprocess.ts
          const {port, secret, failure, runtimeOutdated, error} = await window.ipcRenderer.invoke("startSubprocess");

          // Looks like we need to try and update the java version
          if (runtimeOutdated) {
            return false;
          }

          // The runtime is missing. Starting again won't fix either of these, so don't retry
          if (error) {
            return {
              failure: error as string
            }
          }

          if (failure) {
            return {
              failure: failure.message as string
            }
          }

          if (port && secret) {
            return {
              port,
              secret
            }
          }

          throw new CustomError("Failed to start subprocess", "We've not been able to start the subprocess. We can't recover from this.")
        }, 20);
      } catch (e) {
        throw new CustomError("Failed to start subprocess after 20 attempts", "We've not been able to start the subprocess. We can't recover from this.")
      }
    },
    async appChannel() {
      return await window.ipcRenderer.invoke("action/app/get-channel");
    },
    async changeAppChannel(channel: string) {
      return await window.ipcRenderer.invoke("action/app/change-channel", channel);
    },
    getLicenses() {
      return {
        javascript: licensesData,
        java: javaLicensesData
      }
    },
    cpm: {
      async required() {
        // Required for OW Ads 
        return await window.ipcRenderer.invoke("ow/cpm/is-required");
      },
      async openWindow(arg = "purposes") {
        // Required for OW Ads
        await window.ipcRenderer.invoke("ow/cpm/open-window", arg);
      },
    },
    async getProtocolUrl(): Promise<string | null> {
      return await window.ipcRenderer.invoke("protocol/get-startup-url");
    },
    
    pingAsReady() {
      window.ipcRenderer.send("app/ready");
    }
  },
  
  setupApp() {
    console.debug("Setting up the app from the interface on electron")
    
    window.ipcRenderer.on('parseProtocolURL', (_, data) => {
      handleAction(data);
    });
  },
};

class CustomError extends Error {
  customMessage: string;

  constructor(message: string, customMessage: string) {
    super(message);
    this.name = "CustomError";
    this.customMessage = customMessage;
  }
}

export default Electron;